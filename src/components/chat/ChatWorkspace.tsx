import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Send,
  Paperclip,
  Check,
  CheckCheck,
  Circle,
  Search,
  AlertTriangle,
  Shield,
  File,
  X,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { communicationApi } from '../../services/communicationApi';
import { ddsApi } from '../../services/ddsApi';
import { ConversationItem, MessageAttachmentItem, MessageItem } from '../../types';
import { Avatar } from '../common/Avatar';
import { Button } from '../common/Button';

interface ChatWorkspaceProps {
  initialConversationId?: string;
  onOpenDispute?: (projectId: string, contractId?: string) => void;
}

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  initialConversationId,
  onOpenDispute,
}) => {
  const { user } = useAuth();
  const {
    onlineUserIds,
    typingUsers,
    joinConversation,
    leaveConversation,
    sendRealtimeMessage,
    startTyping,
    stopTyping,
    markAsRead,
    lastMessage,
  } = useSocket();

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(initialConversationId || null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [inputText, setInputText] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [attachedFile, setAttachedFile] = useState<MessageAttachmentItem | null>(null);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Load conversations list
  const loadConversations = async () => {
    try {
      setLoadingConvs(true);
      const res = await communicationApi.getConversations();
      setConversations(res.conversations);
      if (!activeConvId && res.conversations.length > 0) {
        setActiveConvId(res.conversations[0].id);
      }
    } catch (err) {
      console.warn('Could not load conversations:', err);
    } finally {
      setLoadingConvs(false);
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  // When active conversation changes, join room and load messages
  useEffect(() => {
    if (!activeConvId) return;

    joinConversation(activeConvId);
    markAsRead(activeConvId);

    const loadMsgs = async () => {
      setLoadingMsgs(true);
      try {
        const msgList = await communicationApi.getConversationMessages(activeConvId);
        setMessages(msgList);
      } catch (err) {
        console.warn('Could not load messages:', err);
      } finally {
        setLoadingMsgs(false);
      }
    };

    loadMsgs();

    return () => {
      leaveConversation(activeConvId);
    };
  }, [activeConvId]);

  // Handle incoming real-time socket messages
  useEffect(() => {
    if (!lastMessage) return;

    if (lastMessage.conversationId === activeConvId) {
      setMessages((prev) => {
        if (prev.some((m) => m.id === lastMessage.id)) return prev;
        return [...prev, lastMessage];
      });
      markAsRead(activeConvId);
    }

    // Update conversations list preview
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id === lastMessage.conversationId) {
          return {
            ...c,
            lastMessage: {
              content: lastMessage.content,
              senderId: lastMessage.senderId,
              senderName: lastMessage.senderName,
              createdAt: lastMessage.createdAt,
            },
          };
        }
        return c;
      })
    );
  }, [lastMessage, activeConvId]);

  // Scroll to bottom on new message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const activeConv = conversations.find((c) => c.id === activeConvId);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputText(e.target.value);
    if (!activeConvId) return;

    startTyping(activeConvId);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      stopTyping(activeConvId);
    }, 2000);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingAttachment(true);
    setAttachmentError(null);
    try {
      const extras = activeConv?.projectId ? { projectId: activeConv.projectId } : undefined;
      const uploaded = await ddsApi.uploadFile(file, 'INTAKE_ATTACHMENT', extras);
      setAttachedFile({
        id: uploaded.id,
        name: uploaded.originalName,
        size: uploaded.sizeBytes,
        type: uploaded.mimeType,
        url: uploaded.url,
      });
    } catch (err: any) {
      setAttachmentError(err?.message || 'Failed to upload attachment');
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!inputText.trim() && !attachedFile) || !activeConvId) return;

    const content = inputText.trim();
    setInputText('');

    const attachments: MessageAttachmentItem[] | undefined = attachedFile ? [attachedFile] : undefined;
    setAttachedFile(null);

    stopTyping(activeConvId);

    // Send through WebSocket service
    sendRealtimeMessage(activeConvId, content, attachments);

    // Optimistically add to messages
    const optimisticMsg: MessageItem = {
      id: `opt-${Date.now()}`,
      conversationId: activeConvId,
      senderId: user?.id || '',
      senderName: `${user?.firstName || ''} ${user?.lastName || ''}`.trim(),
      senderRole: user?.role || 'FREELANCER',
      type: 'TEXT',
      content,
      attachments,
      status: 'SENT',
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);
  };

  const filteredConversations = conversations.filter((c) => {
    const q = searchFilter.toLowerCase();
    return (
      c.otherUser.name.toLowerCase().includes(q) ||
      (c.projectTitle && c.projectTitle.toLowerCase().includes(q)) ||
      (c.otherUser.companyName && c.otherUser.companyName.toLowerCase().includes(q))
    );
  });

  const isOtherUserOnline = activeConv ? onlineUserIds.has(activeConv.otherUser.id) : false;
  const currentTypingPerson = activeConvId ? typingUsers[activeConvId] : undefined;

  return (
    <div className="bg-white rounded-xl border border-brand-border shadow-2xs overflow-hidden flex flex-col md:flex-row h-[680px]">
      {/* Conversations Sidebar */}
      <div className="w-full md:w-80 border-r border-brand-border flex flex-col bg-brand-surface">
        <div className="p-4 border-b border-brand-border bg-white">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-brand-ink text-sm flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-brand-primary" />
              Direct Messages
            </h2>
            <span className="text-xs bg-brand-lavender text-brand-deep border border-brand-border px-2 py-0.5 rounded-full font-medium">
              {conversations.length} Active
            </span>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-brand-subtle absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-brand-surface border border-brand-border rounded-lg focus:outline-hidden focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary focus:bg-white"
            />
          </div>
        </div>

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto divide-y divide-brand-lavender">
          {loadingConvs ? (
            <div className="p-6 text-center text-xs text-brand-subtle">Loading messages...</div>
          ) : filteredConversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-brand-muted">
              No active conversations found.
            </div>
          ) : (
            filteredConversations.map((c) => {
              const isSelected = c.id === activeConvId;
              const isOnline = onlineUserIds.has(c.otherUser.id);
              return (
                <button
                  key={c.id}
                  onClick={() => setActiveConvId(c.id)}
                  className={`w-full text-left p-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                    isSelected ? 'bg-brand-lavender border-l-4 border-brand-primary' : 'hover:bg-white/80'
                  }`}
                >
                  <div className="relative shrink-0">
                    <Avatar
                      src={c.otherUser.avatarUrl}
                      name={c.otherUser.name}
                      size="md"
                    />
                    <span
                      className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
                        isOnline ? 'bg-emerald-500' : 'bg-brand-lilac'
                      }`}
                      title={isOnline ? 'Online now' : 'Offline'}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-brand-ink truncate">
                        {c.otherUser.name}
                      </span>
                      {c.lastMessage && (
                        <span className="text-[10px] text-brand-subtle shrink-0 ml-1">
                          {new Date(c.lastMessage.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    {c.projectTitle && (
                      <p className="text-[11px] text-brand-primary truncate font-medium mt-0.5">
                        {c.projectTitle}
                      </p>
                    )}
                    <p className="text-xs text-brand-muted truncate mt-1">
                      {c.lastMessage ? c.lastMessage.content : 'No messages yet'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active Conversation Chat Pane */}
      {activeConv ? (
        <div className="flex-1 flex flex-col bg-white">
          {/* Header */}
          <div className="p-4 border-b border-brand-border flex items-center justify-between bg-white shrink-0">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Avatar
                  src={activeConv.otherUser.avatarUrl}
                  name={activeConv.otherUser.name}
                  size="md"
                />
                <span
                  className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
                    isOtherUserOnline ? 'bg-emerald-500' : 'bg-brand-lilac'
                  }`}
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-brand-ink text-sm">
                    {activeConv.otherUser.name}
                  </h3>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded-sm bg-brand-lavender text-brand-muted">
                    {activeConv.otherUser.role}
                  </span>
                  {activeConv.otherUser.companyName && (
                    <span className="text-xs text-brand-subtle">
                      • {activeConv.otherUser.companyName}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs mt-0.5">
                  <span className="text-brand-primary font-medium">
                    {activeConv.projectTitle || 'Marketplace Project'}
                  </span>
                  <span className="text-brand-border">•</span>
                  <span className={isOtherUserOnline ? 'text-emerald-700 font-medium' : 'text-brand-subtle'}>
                    {isOtherUserOnline ? 'Active on platform' : 'Offline'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {onOpenDispute && (
                <button
                  type="button"
                  onClick={() => onOpenDispute(activeConv.projectId, activeConv.contractId)}
                  className="px-2.5 py-1.5 text-xs text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Open Dispute Arbitration"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                  <span>Dispute</span>
                </button>
              )}
            </div>
          </div>

          {/* Safety Notice Banner */}
          <div className="px-4 py-2 bg-brand-surface border-b border-brand-border flex items-center gap-2 text-[11px] text-brand-muted">
            <Shield className="w-3.5 h-3.5 text-brand-primary shrink-0" />
            <span>
              Always keep communications and payments on DDS Expo AI to protect funds in Escrow.
            </span>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-brand-surface/50">
            {loadingMsgs ? (
              <div className="p-8 text-center text-xs text-brand-subtle">Loading conversation...</div>
            ) : messages.length === 0 ? (
              <div className="p-12 text-center text-xs text-brand-subtle">
                No messages yet. Send an opening message to begin collaboration.
              </div>
            ) : (
              messages.map((m) => {
                const isMine = m.senderId === user?.id;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs shadow-2xs ${
                        isMine
                          ? 'bg-brand-primary text-white rounded-br-xs'
                          : 'bg-white text-brand-ink border border-brand-border rounded-bl-xs'
                      }`}
                    >
                      {!isMine && (
                        <p className="text-[10px] font-bold text-brand-muted mb-1">
                          {m.senderName}
                        </p>
                      )}
                      <p className="leading-relaxed whitespace-pre-wrap">{m.content}</p>

                      {/* Attachments */}
                      {m.attachments && m.attachments.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-white/20 space-y-1">
                          {m.attachments.map((att) => (
                            <div
                              key={att.id}
                              className={`flex items-center gap-2 p-1.5 rounded-lg text-[11px] ${
                                isMine ? 'bg-brand-deep/60 text-white' : 'bg-brand-lavender text-brand-ink'
                              }`}
                            >
                              <File className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate flex-1">{att.name}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div
                        className={`text-[10px] mt-1.5 flex items-center justify-end gap-1 ${
                          isMine ? 'text-brand-border' : 'text-brand-subtle'
                        }`}
                      >
                        <span>
                          {new Date(m.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {isMine && (
                          <span>
                            {m.status === 'READ' ? (
                              <CheckCheck className="w-3 h-3 text-emerald-300" />
                            ) : (
                              <Check className="w-3 h-3 text-brand-light" />
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {/* Typing status indicator */}
            {currentTypingPerson && (
              <div className="flex items-center gap-2 text-xs text-brand-muted italic py-1">
                <span className="inline-block w-2 h-2 rounded-full bg-brand-secondary animate-ping" />
                <span>{currentTypingPerson} is typing...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Attachment Error */}
          {attachmentError && (
            <div className="px-4 py-2 bg-rose-50 border-t border-rose-200 flex items-center justify-between text-xs text-rose-700">
              <span>{attachmentError}</span>
              <button
                type="button"
                onClick={() => setAttachmentError(null)}
                className="font-semibold hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Attachment Preview Chip */}
          {attachedFile && (
            <div className="px-4 py-2 bg-brand-lavender border-t border-brand-border flex items-center justify-between text-xs text-brand-deep">
              <div className="flex items-center gap-2 truncate">
                <File className="w-4 h-4 text-brand-primary" />
                <span className="truncate">{attachedFile.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setAttachedFile(null)}
                className="text-brand-muted hover:text-brand-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Input Footer */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 border-t border-brand-border bg-white flex items-center gap-2 shrink-0"
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={handleFileSelected}
            />
            <button
              type="button"
              disabled={uploadingAttachment}
              onClick={() => fileInputRef.current?.click()}
              className="p-2 text-brand-muted hover:text-brand-deep rounded-lg hover:bg-brand-lavender cursor-pointer disabled:opacity-50"
              title="Attach document or asset"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <input
              type="text"
              placeholder="Type your message... (Press Enter to send)"
              value={inputText}
              onChange={handleInputChange}
              className="flex-1 text-xs py-2 px-3.5 bg-brand-surface border border-brand-border rounded-lg focus:outline-hidden focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary focus:bg-white"
            />

            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={uploadingAttachment || (!inputText.trim() && !attachedFile)}
              className="gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{uploadingAttachment ? 'Uploading...' : 'Send'}</span>
            </Button>
          </form>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-brand-surface/50">
          <MessageSquare className="w-12 h-12 text-brand-lilac mb-3" />
          <h3 className="font-semibold text-brand-ink text-sm">No conversation selected</h3>
          <p className="text-xs text-brand-subtle mt-1 max-w-sm">
            Select an active project thread from the list on the left to review messages, exchange attachments, and collaborate with your counterparty.
          </p>
        </div>
      )}
    </div>
  );
};
