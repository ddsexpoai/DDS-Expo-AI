import React, { useEffect, useRef, useState } from 'react';
import {
  CreditCard,
  Download,
  RefreshCw,
  Upload,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Ban,
  QrCode,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { ddsApi, BrandSettings } from '../../services/ddsApi';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { Modal } from '../../components/common/Modal';
import { formatStatus } from '../../utils/format';

const W = 638;
const H = 1011;
const S = W / 360;
const UH = H / S;
const DEEP_VIOLET = '#4C1D95';
const PRIMARY_VIOLET = '#6D28D9';
const LIGHT_VIOLET = '#A78BFA';
const INK = '#1F1635';
const MUTED = '#6B6480';

const LEVELS: Record<string, { label: string; color: string; code: string; validity: string }> = {
  founder: { label: 'FOUNDER', color: '#854D0E', code: 'FDR', validity: 'perm' },
  inhouse: { label: 'IN-HOUSE STAFF', color: '#6D28D9', code: 'EMP', validity: '12' },
  remote: { label: 'REMOTE STAFF', color: '#0F766E', code: 'REM', validity: '6' },
  intern: { label: 'INTERN', color: '#C2410C', code: 'INT', validity: '3' },
};

const DEPARTMENTS = [
  'Leadership & Management',
  'Creative Studio – Design',
  'Creative Studio – Video',
  'Web, Tech & AI Automation',
  'Digital Marketing',
  'Creative & Digital Marketing',
  'Sales & Client Relations',
  'HR, Accounts & Operations',
];

const IC = {
  globe: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z',
  building: 'M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4',
  cal: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4',
  drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  video: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM10 9l5 3-5 3z',
  doc: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5',
  brush: 'M18.4 2.6a2 2 0 0 1 2.8 2.8L12 14.6 9.4 12zM9 14c-2 0-3.5 1.5-3.5 3.5 0 1-.8 2-2 2.5 3 1 7 .5 7.5-3z',
  chart: 'M4 20h16M7 16v-4M12 16V8M17 16V5',
  gear: 'M8.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
};

const PC = { x: 180, y: 183, r: 70 };

function fmtDate(s?: string) {
  if (!s) return '—';
  if (s === 'PERMANENT' || s === 'Permanent') return 'Permanent';
  const parts = s.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return s;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${String(d.getDate()).padStart(2, '0')} ${M[d.getMonth()]} ${d.getFullYear()}`;
}

function addMonthsISO(dojISO: string, months: number): string {
  const parts = dojISO.split('-').map(Number);
  if (parts.length !== 3) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const r = new Date(d.getFullYear(), d.getMonth() + months, d.getDate());
  if (r.getDate() !== d.getDate()) r.setDate(0);
  r.setDate(r.getDate() - 1);
  return `${r.getFullYear()}-${String(r.getMonth() + 1).padStart(2, '0')}-${String(r.getDate()).padStart(2, '0')}`;
}

export const HRIdCardCenterPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const canSensitive = hasPermission('HR_SENSITIVE');
  const canWrite = hasPermission('HR_WRITE');

  const [staffList, setStaffList] = useState<any[]>([]);
  const [cardsList, setCardsList] = useState<any[]>([]);
  const [expiryAlerts, setExpiryAlerts] = useState<any[]>([]);
  const [brand, setBrand] = useState<BrandSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [level, setLevel] = useState('inhouse');
  const [fullName, setFullName] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('Web, Tech & AI Automation');
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().split('T')[0]);
  const [employeeId, setEmployeeId] = useState('DDS/EMP/2026/001');
  const [validityMode, setValidityMode] = useState('12');
  const [customValidTill, setCustomValidTill] = useState('');
  const [bloodGroup, setBloodGroup] = useState('B+');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [photoFileId, setPhotoFileId] = useState<string | undefined>(undefined);
  const [includeQr, setIncludeQr] = useState(true);

  // Photo crop
  const [zoom, setZoom] = useState(1);
  const [px, setPx] = useState(0);
  const [py, setPy] = useState(0);
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [monoLogoImg, setMonoLogoImg] = useState<HTMLImageElement | null>(null);
  const [qrImg, setQrImg] = useState<HTMLImageElement | null>(null);

  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);

  // Actions & Modals
  const [issuing, setIssuing] = useState(false);
  const [duplicateConflict, setDuplicateConflict] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<any | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [staff, cards, alerts, brandRes] = await Promise.all([
        ddsApi.listInternalStaff(),
        ddsApi.listIdCards(),
        ddsApi.getIdCardExpiryAlerts(),
        ddsApi.getBrandSettings(),
      ]);
      setStaffList(staff);
      setCardsList(cards);
      setExpiryAlerts(alerts);
      setBrand(brandRes);

      if (!selectedStaffId && staff.length > 0) {
        selectEmployee(staff[0]);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load HR ID card records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const img = new Image();
    img.src = '/assets/dds-expo-ai-logo.svg';
    img.onload = () => setLogoImg(img);

    const monoImg = new Image();
    monoImg.src = '/assets/dds-expo-ai-mono.svg';
    monoImg.onload = () => setMonoLogoImg(monoImg);

    loadAll();
  }, []);

  const selectEmployee = async (st: any) => {
    setSelectedStaffId(st.id);
    setLevel(st.level || 'inhouse');
    setFullName(st.fullName || '');
    setDesignation(st.designation || '');
    setDepartment(st.department || 'Web, Tech & AI Automation');
    setJoiningDate(st.joiningDate || new Date().toISOString().split('T')[0]);
    setEmployeeId(st.employeeId || '');
    setValidityMode(LEVELS[st.level || 'inhouse']?.validity || '12');
    setBloodGroup(st.bloodGroup || 'B+');
    setEmergencyContact(st.emergencyContact || '');
    setPhotoFileId(st.photoFileId);
    setDuplicateConflict(false);

    if (st.photoFileId) {
      try {
        const signed = await ddsApi.getSignedFileUrl(st.photoFileId);
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => setPhotoImg(im);
        im.src = signed.url;
      } catch {
        setPhotoImg(null);
      }
    } else {
      setPhotoImg(null);
    }
  };

  const handleFetchNextId = async () => {
    try {
      const preview = await ddsApi.getNextEmployeeIdPreview(level, joiningDate);
      setEmployeeId(preview.employeeId);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to preview next atomic Employee ID.');
    }
  };

  // Generate QR image whenever employeeId or canonicalUrl changes
  useEffect(() => {
    if (!includeQr || !employeeId) {
      setQrImg(null);
      return;
    }
    const verifyUrl = `${brand?.canonicalUrl || 'https://ddsexpoai.ai'}/verify/${encodeURIComponent(employeeId)}`;
    QRCode.toDataURL(verifyUrl, { width: 160, margin: 1, color: { dark: DEEP_VIOLET, light: '#FFFFFF' } })
      .then((url) => {
        const im = new Image();
        im.onload = () => setQrImg(im);
        im.src = url;
      })
      .catch(() => setQrImg(null));
  }, [includeQr, employeeId, brand?.canonicalUrl]);

  const todayISO = new Date().toISOString().split('T')[0];

  const computeEffectiveValidTillISO = () => {
    if (validityMode === 'perm') return 'PERMANENT';
    if (validityMode === 'custom') return customValidTill;
    return addMonthsISO(todayISO, parseInt(validityMode, 10) || 12);
  };

  const isCustomValidityPast =
    validityMode === 'custom' && Boolean(customValidTill) && customValidTill < todayISO;

  const getPhotoGeom = (im: HTMLImageElement) => {
    const iw = im.naturalWidth;
    const ih = im.naturalHeight;
    const R = PC.r;
    const s = Math.max((2 * R) / iw, (2 * R) / ih) * zoom;
    const dw = iw * s;
    const dh = ih * s;
    return {
      dw,
      dh,
      sx: dw / 2 - R,
      sy: dh / 2 - R,
      dx: PC.x - dw / 2 - (px / 100) * (dw / 2 - R),
      dy: PC.y - dh / 2 - (py / 100) * (dh / 2 - R),
    };
  };

  // Canvas drawing primitives faithfully matching reference
  const renderCanvases = () => {
    const lv = LEVELS[level] || LEVELS.inhouse;
    const validISO = computeEffectiveValidTillISO();
    const validLabel = validISO === 'PERMANENT' ? 'Permanent' : fmtDate(validISO);
    const displayName = fullName.trim() || 'Full Name';
    const displayRole = (designation.trim() || 'Designation').toUpperCase();
    const displayId = employeeId.trim() || 'DDS/EMP/2026/001';
    const displayDoj = fmtDate(joiningDate);
    const displayWeb = (brand?.websiteDisplay || brand?.canonicalUrl || 'https://ddsexpoai.ai').replace(/^https?:\/\//, '');
    const displayEntity = brand?.legalEntity || brand?.platformName || 'DDS Expo AI';
    const hasConfiguredAddress = Boolean(brand?.registeredAddress && brand.registeredAddress.trim());
    const displayAddressHr = hasConfiguredAddress
      ? [brand?.registeredAddress?.trim(), brand?.hrEmail?.trim()].filter(Boolean).join(' · ')
      : brand?.hrEmail?.trim() || 'hr@ddsexpoai.ai · ddsexpoai.ai';
    const displaySocial = brand?.socialHandle || '@ddsexpoai';

    const F = (w: string, sz: number) => `${w} ${sz}px Poppins, system-ui, sans-serif`;
    const poly = (c: CanvasRenderingContext2D, pts: number[][], col: string) => {
      c.beginPath();
      pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
      c.closePath();
      c.fillStyle = col;
      c.fill();
    };
    const rr = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    };
    const spW = (c: CanvasRenderingContext2D, t: string, sp: number) => {
      let w = 0;
      const arr = [...t];
      for (const ch of arr) w += c.measureText(ch).width;
      return w + sp * Math.max(0, arr.length - 1);
    };
    const spaced = (c: CanvasRenderingContext2D, t: string, x: number, y: number, sp: number, al: 'left' | 'center' | 'right') => {
      const w = spW(c, t, sp);
      let cx = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x;
      c.textAlign = 'left';
      for (const ch of t) {
        c.fillText(ch, cx, y);
        cx += c.measureText(ch).width + sp;
      }
    };
    const fit = (c: CanvasRenderingContext2D, t: string, wt: string, max: number, min: number, maxW: number, sp = 0) => {
      let sz = max;
      for (; sz > min; sz -= 0.25) {
        c.font = F(wt, sz);
        if (spW(c, t, (sp * sz) / max) <= maxW) break;
      }
      c.font = F(wt, sz);
      return sz;
    };
    const icon = (c: CanvasRenderingContext2D, d: string, x: number, y: number, size: number, col: string, lw = 1.8) => {
      c.save();
      c.translate(x, y);
      c.scale(size / 24, size / 24);
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.stroke(new Path2D(d));
      c.restore();
    };
    const drawLogo = (c: CanvasRenderingContext2D, useMono = false) => {
      const target = useMono && monoLogoImg && monoLogoImg.naturalWidth ? monoLogoImg : logoImg;
      if (target && target.naturalWidth) {
        const maxW = useMono ? 176 : 210;
        const maxH = useMono ? 44 : 52;
        const ratio = Math.min(maxW / target.naturalWidth, maxH / target.naturalHeight);
        const w = target.naturalWidth * ratio;
        const h = target.naturalHeight * ratio;
        c.drawImage(target, 180 - w / 2, useMono ? 28 : 26, w, h);
      }
    };
    const band = (c: CanvasRenderingContext2D) => {
      c.fillStyle = DEEP_VIOLET;
      c.fillRect(0, 512, 360, UH - 512 + 1);
      poly(c, [[360, 494], [360, UH + 1], [190, UH + 1]], PRIMARY_VIOLET);
    };

    // FRONT
    const fcv = frontCanvasRef.current;
    if (fcv) {
      const c = fcv.getContext('2d');
      if (c) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, W, H);
        c.setTransform(S, 0, 0, S, 0, 0);
        c.textBaseline = 'alphabetic';

        c.fillStyle = '#FFFFFF';
        c.fillRect(0, 0, 360, UH + 1);
        poly(c, [[0, 100], [118, 172], [118, 194], [0, 266]], DEEP_VIOLET);
        poly(c, [[360, 100], [242, 172], [242, 194], [360, 266]], DEEP_VIOLET);
        poly(c, [[360, 100], [360, 128], [242, 172]], LIGHT_VIOLET);
        band(c);
        drawLogo(c, false);

        c.beginPath();
        c.arc(PC.x, PC.y, 79, 0, Math.PI * 2);
        c.fillStyle = PRIMARY_VIOLET;
        c.fill();
        c.beginPath();
        c.arc(PC.x, PC.y, 76, 0, Math.PI * 2);
        c.fillStyle = '#FFFFFF';
        c.fill();

        c.save();
        c.beginPath();
        c.arc(PC.x, PC.y, PC.r, 0, Math.PI * 2);
        c.clip();
        if (photoImg && photoImg.naturalWidth) {
          const g = getPhotoGeom(photoImg);
          c.drawImage(photoImg, g.dx, g.dy, g.dw, g.dh);
        } else {
          c.fillStyle = '#F5F3FF';
          c.fillRect(PC.x - PC.r, PC.y - PC.r, PC.r * 2, PC.r * 2);
          c.fillStyle = '#C4B5FD';
          c.beginPath();
          c.arc(PC.x, PC.y - 14, 25, 0, Math.PI * 2);
          c.fill();
          c.beginPath();
          c.arc(PC.x, PC.y + 76, 50, Math.PI, 0);
          c.fill();
        }
        c.restore();

        c.fillStyle = INK;
        fit(c, displayName, '700', 22, 12, 310);
        c.textAlign = 'center';
        c.fillText(displayName, 180, 292);
        const rs = fit(c, displayRole, '600', 10.5, 7, 320, 2.6);
        c.fillStyle = MUTED;
        spaced(c, displayRole, 180, 312, (2.6 * rs) / 10.5, 'center');
        c.fillStyle = PRIMARY_VIOLET;
        c.fillRect(158, 321, 44, 3);

        c.font = F('700', 9.5);
        const lw = spW(c, lv.label, 1.6) + 26;
        rr(c, 180 - lw / 2, 331, lw, 19, 9.5);
        c.fillStyle = lv.color;
        c.fill();
        c.fillStyle = '#FFFFFF';
        spaced(c, lv.label, 180, 344.3, 1.6, 'center');

        rr(c, 40, 364, 280, 60, 10);
        c.fillStyle = '#FAF8FF';
        c.fill();
        c.strokeStyle = '#E9DDFB';
        c.lineWidth = 1;
        c.stroke();
        c.font = F('600', 9);
        c.fillStyle = MUTED;
        spaced(c, 'EMPLOYEE ID', 56, 384, 1.1, 'left');
        spaced(c, 'VALID TILL', 304, 384, 1.1, 'right');
        c.fillStyle = DEEP_VIOLET;
        fit(c, displayId, '700', 15, 9, 150);
        c.textAlign = 'left';
        c.fillText(displayId, 56, 407);
        fit(c, validLabel, '700', 15, 9, 96);
        c.textAlign = 'right';
        c.fillText(validLabel, 304, 407);

        c.font = F('600', 9);
        c.fillStyle = '#736B88';
        spaced(c, 'PEOPLE · IDEAS · TECHNOLOGY · GROWTH', 180, 458, 2.2, 'center');

        icon(c, IC.globe, 24, 531, 20, '#FFFFFF');
        c.font = F('500', 13);
        c.fillStyle = '#FFFFFF';
        c.textAlign = 'left';
        c.fillText(displayWeb, 52, 546);
      }
    }

    // BACK
    const bcv = backCanvasRef.current;
    if (bcv) {
      const c = bcv.getContext('2d');
      if (c) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, W, H);
        c.setTransform(S, 0, 0, S, 0, 0);
        c.textBaseline = 'alphabetic';

        c.fillStyle = '#FFFFFF';
        c.fillRect(0, 0, 360, UH + 1);
        c.beginPath();
        c.arc(352, 6, 56, 0, Math.PI * 2);
        c.fillStyle = '#F5F3FF';
        c.fill();
        band(c);
        drawLogo(c, true);

        const rows = [
          [IC.building, 'Department', department],
          [IC.cal, 'Date of Joining', displayDoj],
          [IC.drop, 'Blood Group', canSensitive ? bloodGroup : 'Restricted'],
          [IC.phone, 'Emergency Contact', canSensitive ? emergencyContact || '—' : 'Restricted'],
        ];
        rows.forEach((r, i) => {
          const y = 108 + i * 46;
          icon(c, r[0], 30, y + 11, 22, PRIMARY_VIOLET);
          c.fillStyle = '#E9DDFB';
          c.fillRect(64, y + 7, 1, 30);
          c.font = F('400', 10);
          c.fillStyle = MUTED;
          c.textAlign = 'left';
          c.fillText(r[1], 76, y + 19);
          c.fillStyle = INK;
          fit(c, r[2], '700', 13, 9, includeQr ? 195 : 254);
          c.fillText(r[2], 76, y + 37);
        });

        if (includeQr && qrImg) {
          rr(c, 282, 232, 52, 52, 6);
          c.fillStyle = '#FAF8FF';
          c.fill();
          c.strokeStyle = '#E9DDFB';
          c.lineWidth = 1;
          c.stroke();
          c.drawImage(qrImg, 285, 235, 46, 46);
        }

        c.fillStyle = '#E9DDFB';
        c.fillRect(30, 300, 300, 1);
        c.font = F('700', 9.5);
        c.fillStyle = MUTED;
        spaced(c, 'OUR SERVICES', 180, 321, 2, 'center');

        const sv = [
          [IC.bulb, 'AI Creatives'],
          [IC.video, 'AI Videos'],
          [IC.doc, 'AI Content'],
          [IC.brush, 'AI Branding'],
          [IC.chart, 'AI Lead Generation'],
          [IC.gear, 'AI Automation'],
        ];
        sv.forEach((s, i) => {
          const cx = 80 + (i % 3) * 100;
          const cy = i < 3 ? 348 : 406;
          c.save();
          c.shadowColor = 'rgba(76,29,149,0.16)';
          c.shadowBlur = 8;
          c.shadowOffsetY = 2;
          c.beginPath();
          c.arc(cx, cy, 17, 0, Math.PI * 2);
          c.fillStyle = '#FFFFFF';
          c.fill();
          c.restore();
          icon(c, s[0], cx - 9, cy - 9, 18, PRIMARY_VIOLET, 2);
          c.font = F('600', 9.5);
          c.fillStyle = INK;
          c.textAlign = 'center';
          c.fillText(s[1], cx, cy + 31);
        });

        c.textAlign = 'center';
        c.font = F('700', 11.5);
        c.fillStyle = DEEP_VIOLET;
        c.fillText(displayEntity, 180, hasConfiguredAddress ? 460 : 472);
        c.fillStyle = MUTED;
        if (hasConfiguredAddress) {
          // Address and HR email on separate lines, each shrunk to fit the card width (never cut off).
          fit(c, brand!.registeredAddress.trim(), '400', 9, 6.5, 320);
          c.fillText(brand!.registeredAddress.trim(), 180, 474);
          const hrLine = brand?.hrEmail?.trim();
          if (hrLine) {
            fit(c, hrLine, '400', 9, 6.5, 320);
            c.fillText(hrLine, 180, 486);
          }
          c.font = F('400', 8);
          c.fillStyle = '#736B88';
          c.fillText('If found, please return to the above address.', 180, hrLine ? 499 : 488);
        } else {
          fit(c, displayAddressHr, '400', 9, 6.5, 320);
          c.fillText(displayAddressHr, 180, 488);
        }

        const sx = [33, 63, 93, 123];
        sx.forEach((x) => {
          c.beginPath();
          c.arc(x, 541, 13, 0, Math.PI * 2);
          c.fillStyle = '#FFFFFF';
          c.fill();
        });
        c.font = F('800', 11);
        c.fillStyle = DEEP_VIOLET;
        c.textAlign = 'center';
        c.fillText('in', 33, 545);
        c.save();
        c.strokeStyle = DEEP_VIOLET;
        c.lineWidth = 1.8;
        rr(c, 56, 534, 14, 14, 4);
        c.stroke();
        c.beginPath();
        c.arc(63, 541, 3.4, 0, Math.PI * 2);
        c.stroke();
        c.restore();
        poly(c, [[89, 535.5], [89, 546.5], [98, 541]], DEEP_VIOLET);
        c.save();
        c.strokeStyle = DEEP_VIOLET;
        c.lineWidth = 2.2;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(118, 536);
        c.lineTo(128, 546);
        c.moveTo(128, 536);
        c.lineTo(118, 546);
        c.stroke();
        c.restore();
        c.font = F('400', 11.5);
        c.fillStyle = '#FFFFFF';
        c.textAlign = 'left';
        c.fillText('Follow us ', 145, 545.5);
        const fw = c.measureText('Follow us ').width;
        c.font = F('700', 11.5);
        c.fillText(displaySocial, 145 + fw, 545.5);
      }
    }
  };

  useEffect(() => {
    const raf = requestAnimationFrame(renderCanvases);
    return () => cancelAnimationFrame(raf);
  }, [
    level,
    fullName,
    designation,
    department,
    joiningDate,
    employeeId,
    validityMode,
    customValidTill,
    bloodGroup,
    emergencyContact,
    zoom,
    px,
    py,
    photoImg,
    logoImg,
    monoLogoImg,
    qrImg,
    includeQr,
    brand,
    canSensitive,
  ]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      const im = new Image();
      im.onload = () => {
        setPhotoImg(im);
        setZoom(1);
        setPx(0);
        setPy(0);
      };
      im.src = reader.result as string;
    };
    reader.readAsDataURL(file);

    if (canWrite) {
      try {
        const up = await ddsApi.uploadFile(file, 'HR_PHOTO');
        setPhotoFileId(up.id);
        setSuccessMsg('Staff ID photo uploaded and securely attached.');
      } catch (err: any) {
        setErrorMsg(err?.message || 'Photo upload failed.');
      }
    }
    e.target.value = '';
  };

  const handleIssueCard = async (reissue = false) => {
    if (!selectedStaffId) {
      setErrorMsg('Select an internal employee first.');
      return;
    }
    setIssuing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const validTill = computeEffectiveValidTillISO();
      const created: any = await ddsApi.issueIdCard({
        staffId: selectedStaffId,
        reissue,
        validTill,
        validityMode,
        designation,
        department,
        bloodGroup: canSensitive ? bloodGroup : undefined,
        emergencyContact: canSensitive ? emergencyContact : undefined,
        photoFileId,
      });
      setDuplicateConflict(false);
      setSuccessMsg(`Official ID Card v${created.version} issued for ${created.employeeId}.`);
      await loadAll();
    } catch (err: any) {
      if (err?.code === 'ACTIVE_ID_CARD_ALREADY_EXISTS' || err?.status === 409) {
        setDuplicateConflict(true);
      } else {
        setErrorMsg(err?.message || 'Unable to issue ID card.');
      }
    } finally {
      setIssuing(false);
    }
  };

  const handleRevokeCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokeTarget) return;
    try {
      await ddsApi.revokeIdCard(revokeTarget.id, revokeReason || 'Revoked by HR');
      setRevokeTarget(null);
      setRevokeReason('');
      setSuccessMsg('ID card revoked and recorded in audit log.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to revoke ID card.');
    }
  };

  const baseFileName = () =>
    `DDS-ID_${employeeId}_${fullName || 'Staff'}`.replace(/[\/\\:*?"<>|]+/g, '-').replace(/\s+/g, '-');

  const downloadBlob = (filename: string, blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleDownloadPng = (side: 'front' | 'back') => {
    const cv = side === 'front' ? frontCanvasRef.current : backCanvasRef.current;
    if (!cv) return;
    cv.toBlob((blob) => {
      if (blob) downloadBlob(`${baseFileName()}_${side}.png`, blob);
    }, 'image/png');
  };

  const handleDownloadPdf = () => {
    const fcv = frontCanvasRef.current;
    const bcv = backCanvasRef.current;
    if (!fcv || !bcv) return;
    const doc = new jsPDF({ unit: 'mm', format: [54, 85.6], orientation: 'portrait', compress: true });
    doc.addImage(fcv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 54, 85.6, undefined, 'FAST');
    doc.addPage([54, 85.6], 'portrait');
    doc.addImage(bcv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 54, 85.6, undefined, 'FAST');
    downloadBlob(`${baseFileName()}.pdf`, doc.output('blob'));
  };

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6">
        <div className="dds-gradient-dark text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-brand-light" />
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">DDS Expo HR ID Card Center</h1>
            </div>
            <p className="text-xs text-brand-border mt-1">
              CR80 (54 × 85.6 mm · 638 × 1011 px @ 300 DPI) official staff badge generator, lifecycle registry, and QR verification.
            </p>
          </div>
          <Button variant="outline-inverse" size="sm" onClick={loadAll} leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}>
            Refresh Directory
          </Button>
        </div>

        {errorMsg && <Alert type="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />}
        {successMsg && <Alert type="success" message={successMsg} onDismiss={() => setSuccessMsg(null)} />}

        {expiryAlerts.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">ID Card Renewal Alerts ({expiryAlerts.length})</p>
              <p className="mt-0.5">
                {expiryAlerts.map((a: any) => `${a.fullName} (${a.employeeId}: ${a.expired ? 'Expired' : `${a.daysRemaining}d left`})`).join(' · ')}
              </p>
            </div>
          </div>
        )}

        {duplicateConflict && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0" />
              <span>An active ID card already exists for <strong>{fullName}</strong>. Choose Reissue Card to mark the previous card as REISSUED.</span>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setDuplicateConflict(false)}>Dismiss</Button>
              <Button variant="primary" size="sm" isLoading={issuing} onClick={() => handleIssueCard(true)}>Reissue Card</Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Form */}
          <div className="xl:col-span-5 bg-white rounded-2xl border border-brand-border p-6 space-y-5 shadow-2xs">
            <div>
              <label htmlFor="hridcardcenterpage-select-staff-employee" className="block text-xs font-bold text-brand-ink mb-1">Select Staff Employee</label>
              <select id="hridcardcenterpage-select-staff-employee"
                value={selectedStaffId}
                onChange={(e) => {
                  const found = staffList.find((s) => s.id === e.target.value);
                  if (found) selectEmployee(found);
                }}
                className="w-full text-xs border border-brand-border rounded-lg p-2.5 bg-white text-brand-ink font-semibold focus:border-brand-primary focus:outline-none"
              >
                <option value="">— Select Internal Staff —</option>
                {staffList.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.employeeId} — {st.fullName} ({st.level})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label htmlFor="hridcardcenterpage-staff-level" className="block font-semibold text-brand-muted mb-1">Staff Level</label>
                <select id="hridcardcenterpage-staff-level"
                  value={level}
                  onChange={(e) => {
                    setLevel(e.target.value);
                    setValidityMode(LEVELS[e.target.value]?.validity || '12');
                  }}
                  className="w-full border border-brand-lilac rounded-lg p-2 bg-white"
                >
                  <option value="founder">Level 1 — Founder</option>
                  <option value="inhouse">Level 2 — In-House Staff</option>
                  <option value="remote">Level 3 — Remote Staff</option>
                  <option value="intern">Level 4 — Intern</option>
                </select>
              </div>
              <div>
                <label htmlFor="hridcardcenterpage-full-name" className="block font-semibold text-brand-muted mb-1">Full Name</label>
                <input id="hridcardcenterpage-full-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full border border-brand-lilac rounded-lg p-2"
                />
              </div>
              <div>
                <label htmlFor="hridcardcenterpage-designation" className="block font-semibold text-brand-muted mb-1">Designation</label>
                <input id="hridcardcenterpage-designation"
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="w-full border border-brand-lilac rounded-lg p-2"
                />
              </div>
              <div>
                <label htmlFor="hridcardcenterpage-department" className="block font-semibold text-brand-muted mb-1">Department</label>
                <select id="hridcardcenterpage-department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full border border-brand-lilac rounded-lg p-2 bg-white"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="idcard-employee-id" className="block font-semibold text-brand-muted mb-1">Employee ID</label>
                <div className="flex items-center gap-2">
                  <input
                    id="idcard-employee-id"
                    type="text"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    className="min-w-0 flex-1 border border-brand-lilac rounded-lg p-2 font-mono"
                  />
                  <Button variant="outline" size="sm" className="shrink-0" onClick={handleFetchNextId}>
                    Next ID
                  </Button>
                </div>
              </div>
              <div>
                <label htmlFor="hridcardcenterpage-date-of-joining" className="block font-semibold text-brand-muted mb-1">Date of Joining</label>
                <input id="hridcardcenterpage-date-of-joining"
                  type="date"
                  value={joiningDate}
                  onChange={(e) => setJoiningDate(e.target.value)}
                  className="w-full border border-brand-lilac rounded-lg p-2"
                />
              </div>
              <div>
                <label htmlFor="hridcardcenterpage-validity-from-issue-date" className="block font-semibold text-brand-muted mb-1">Validity (from Issue Date)</label>
                <select id="hridcardcenterpage-validity-from-issue-date"
                  value={validityMode}
                  onChange={(e) => setValidityMode(e.target.value)}
                  className="w-full border border-brand-lilac rounded-lg p-2 bg-white"
                >
                  <option value="perm">Permanent</option>
                  <option value="3">3 months</option>
                  <option value="6">6 months</option>
                  <option value="12">1 year</option>
                  <option value="24">2 years</option>
                  <option value="custom">Custom date</option>
                </select>
              </div>
              {validityMode === 'custom' && (
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="hridcardcenterpage-custom-valid-till" className="block font-semibold text-brand-muted">Custom Valid Till</label>
                  <input id="hridcardcenterpage-custom-valid-till"
                    type="date"
                    value={customValidTill}
                    onChange={(e) => setCustomValidTill(e.target.value)}
                    className="w-full border border-brand-lilac rounded-lg p-2"
                  />
                  {isCustomValidityPast && (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-2 text-[11px]">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>Warning: The selected custom validity date ({fmtDate(customValidTill)}) is in the past.</span>
                    </div>
                  )}
                </div>
              )}

              {canSensitive && (
                <>
                  <div>
                    <label htmlFor="hridcardcenterpage-blood-group" className="block font-semibold text-brand-muted mb-1">Blood Group</label>
                    <select id="hridcardcenterpage-blood-group"
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value)}
                      className="w-full border border-brand-lilac rounded-lg p-2 bg-white"
                    >
                      {['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−'].map((bg) => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="hridcardcenterpage-emergency-contact" className="block font-semibold text-brand-muted mb-1">Emergency Contact</label>
                    <input id="hridcardcenterpage-emergency-contact"
                      type="tel"
                      value={emergencyContact}
                      onChange={(e) => setEmergencyContact(e.target.value)}
                      placeholder="+91 ..."
                      className="w-full border border-brand-lilac rounded-lg p-2"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Photo Upload & Crop */}
            <div className="space-y-3 pt-2 border-t border-brand-border">
              <label className="flex items-center justify-center gap-2 p-3 border border-dashed border-brand-light bg-brand-surface rounded-xl text-xs font-semibold text-brand-deep hover:border-brand-primary hover:bg-brand-lavender cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-brand-primary" />
                <span>Upload Staff Photo (JPG / PNG)</span>
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
              </label>

              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <label className="block text-brand-muted">Zoom ({zoom.toFixed(2)}x)</label>
                  <input type="range" aria-label="Photo zoom" min="1" max="3" step="0.01" value={zoom} onChange={(e) => setZoom(parseFloat(e.target.value))} className="w-full accent-brand-primary" />
                </div>
                <div>
                  <label htmlFor="hridcardcenterpage-left-right" className="block text-brand-muted">Left / Right</label>
                  <input id="hridcardcenterpage-left-right" type="range" min="-100" max="100" step="1" value={px} onChange={(e) => setPx(parseFloat(e.target.value))} className="w-full accent-brand-primary" />
                </div>
                <div>
                  <label htmlFor="hridcardcenterpage-up-down" className="block text-brand-muted">Up / Down</label>
                  <input id="hridcardcenterpage-up-down" type="range" min="-100" max="100" step="1" value={py} onChange={(e) => setPy(parseFloat(e.target.value))} className="w-full accent-brand-primary" />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-brand-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeQr}
                  onChange={(e) => setIncludeQr(e.target.checked)}
                  className="accent-brand-primary"
                />
                <QrCode className="w-3.5 h-3.5 text-brand-primary" />
                <span>Include Official Verification QR Code on Card Back</span>
              </label>
            </div>

            {canWrite && (
              <div className="flex flex-wrap gap-2 pt-2">
                <Button
                  variant="primary"
                  size="md"
                  className="flex-1"
                  isLoading={issuing}
                  onClick={() => handleIssueCard(false)}
                  leftIcon={<CheckCircle2 className="w-4 h-4" />}
                >
                  Issue &amp; Save Card Record
                </Button>
                <Button
                  variant="outline"
                  size="md"
                  isLoading={issuing}
                  onClick={() => handleIssueCard(true)}
                >
                  Reissue
                </Button>
              </div>
            )}
          </div>

          {/* Right Live Preview */}
          <div className="xl:col-span-7 bg-white rounded-2xl border border-brand-border p-6 space-y-5 shadow-2xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-base font-bold text-brand-ink">Live CR80 Print Preview</h2>
                <p className="text-xs text-brand-muted">54 × 85.6 mm · 638 × 1011 px · Drag photo directly on Front card</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" size="sm" onClick={handleDownloadPdf} leftIcon={<Download className="w-3.5 h-3.5" />}>
                  PDF (Front + Back)
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleDownloadPng('front')}>Front PNG</Button>
                <Button variant="outline" size="sm" onClick={() => handleDownloadPng('back')}>Back PNG</Button>
              </div>
            </div>

            <div className="bg-brand-lavender border border-brand-border rounded-xl p-6 flex flex-wrap justify-center gap-6">
              <div className="flex flex-col items-center gap-2">
                <span className="text-[11px] font-bold tracking-widest text-brand-deep">FRONT</span>
                <canvas
                  ref={frontCanvasRef}
                  width={W}
                  height={H}
                  onPointerDown={(e) => {
                    if (!photoImg) return;
                    dragRef.current = { x: e.clientX, y: e.clientY };
                    (e.target as HTMLElement).setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    if (!dragRef.current || !photoImg) return;
                    const rect = (e.target as HTMLElement).getBoundingClientRect();
                    const k = 360 / rect.width;
                    const g = getPhotoGeom(photoImg);
                    const ddx = (e.clientX - dragRef.current.x) * k;
                    const ddy = (e.clientY - dragRef.current.y) * k;
                    dragRef.current = { x: e.clientX, y: e.clientY };
                    const clamp = (v: number) => Math.max(-100, Math.min(100, v));
                    if (g.sx > 0.5) setPx((prev) => clamp(prev - (ddx / g.sx) * 100));
                    if (g.sy > 0.5) setPy((prev) => clamp(prev - (ddy / g.sy) * 100));
                  }}
                  onPointerUp={() => { dragRef.current = null; }}
                  onPointerCancel={() => { dragRef.current = null; }}
                  className="w-[260px] max-w-full h-auto rounded-2xl shadow-lg bg-white cursor-grab active:cursor-grabbing touch-none"
                />
              </div>

              <div className="flex flex-col items-center gap-2">
                <span className="text-[11px] font-bold tracking-widest text-brand-deep">BACK</span>
                <canvas
                  ref={backCanvasRef}
                  width={W}
                  height={H}
                  className="w-[260px] max-w-full h-auto rounded-2xl shadow-lg bg-white"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Issued ID Cards Registry Table */}
        <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-4 shadow-2xs">
          <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink">
            Issued ID Card Registry &amp; Lifecycle History ({cardsList.length})
          </h2>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Issued ID card registry">
            <table className="w-full text-left text-xs">
              <thead className="bg-brand-surface text-brand-muted uppercase text-[10px] border-y border-brand-border">
                <tr>
                  <th className="py-2.5 px-3">Employee ID</th>
                  <th className="py-2.5 px-3">Name &amp; Role</th>
                  <th className="py-2.5 px-3">Version</th>
                  <th className="py-2.5 px-3">Valid Till</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {cardsList.map((c) => (
                  <tr key={c.id} className="hover:bg-brand-surface">
                    <td className="py-2.5 px-3 font-mono font-bold text-brand-deep">{c.employeeId}</td>
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-brand-ink">{c.fullName}</p>
                      <p className="text-[11px] text-brand-muted">{c.designation} · {c.department}</p>
                    </td>
                    <td className="py-2.5 px-3">v{c.version}</td>
                    <td className="py-2.5 px-3">{c.validTill}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          c.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : c.status === 'REVOKED'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-brand-lavender text-brand-muted'
                        }`}
                      >
                        {formatStatus(c.status)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {canWrite && c.status === 'ACTIVE' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600"
                          onClick={() => setRevokeTarget(c)}
                          leftIcon={<Ban className="w-3.5 h-3.5" />}
                        >
                          Revoke
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Revoke Modal */}
      <Modal
        isOpen={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title={`Revoke ID Card: ${revokeTarget?.employeeId || ''}`}
      >
        <form onSubmit={handleRevokeCard} className="space-y-4">
          <input
            type="text"
            value={revokeReason}
            onChange={(e) => setRevokeReason(e.target.value)}
            placeholder="Reason for revocation (e.g., Lost card, Role change, Offboarded)"
            className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setRevokeTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger" size="sm">Confirm Revoke</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};
