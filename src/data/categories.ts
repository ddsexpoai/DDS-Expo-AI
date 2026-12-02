import { Category } from '../types';

// Structural taxonomy fallback with zeroed counts (live projectCount & freelancerCount are loaded from /api/categories)
export const categories: Category[] = [
  {
    id: 'cat-1',
    slug: 'web-development',
    name: 'Web Development',
    description: 'Build modern responsive websites, single-page apps, and full-stack systems.',
    iconName: 'Code',
    projectCount: 0,
    freelancerCount: 0,
    subcategories: ['React & Next.js Frontends', 'Full Stack Node / Python', 'E-Commerce Solutions', 'API & Microservices Architecture'],
  },
  {
    id: 'cat-2',
    slug: 'design-creative',
    name: 'Design & Creative',
    description: 'UI/UX design, brand systems, typography, design systems, and illustration.',
    iconName: 'Palette',
    projectCount: 0,
    freelancerCount: 0,
    subcategories: ['UI/UX Product Design', 'Brand Identity & Visual Guidelines', 'Design Systems in Figma', 'Motion & Interactive Graphics'],
  },
  {
    id: 'cat-3',
    slug: 'ai-machine-learning',
    name: 'AI & Machine Learning',
    description: 'LLM agents, vector embeddings, fine-tuning, ML pipelines, and computer vision.',
    iconName: 'Cpu',
    projectCount: 0,
    freelancerCount: 0,
    subcategories: ['LLM Integration & RAG Systems', 'Custom Model Fine-tuning', 'AI Voice & Speech Agents', 'Data Pipeline Engineering'],
  },
  {
    id: 'cat-4',
    slug: 'mobile-development',
    name: 'Mobile Development',
    description: 'Native iOS & Android engineering, React Native, and cross-platform apps.',
    iconName: 'Smartphone',
    projectCount: 0,
    freelancerCount: 0,
    subcategories: ['React Native Cross-Platform', 'iOS Swift / SwiftUI', 'Android Kotlin & Jetpack'],
  },
];
