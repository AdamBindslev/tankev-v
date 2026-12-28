import React from 'react';
import {
  Anchor,
  BookOpen,
  Brain,
  Check,
  Clock,
  Compass,
  Eye,
  Feather,
  Flag,
  Flame,
  Globe,
  Heart,
  Key,
  Layers,
  Leaf,
  Lightbulb,
  MapPin,
  MessageCircle,
  Puzzle,
  Scale,
  Shield,
  Sparkles,
  Star,
  Target,
  Wind,
  Zap,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  sparkles: Sparkles,
  compass: Compass,
  lightbulb: Lightbulb,
  'book-open': BookOpen,
  layers: Layers,
  target: Target,
  flame: Flame,
  leaf: Leaf,
  brain: Brain,
  scale: Scale,
  clock: Clock,
  anchor: Anchor,
  heart: Heart,
  eye: Eye,
  puzzle: Puzzle,
  'message-circle': MessageCircle,
  shield: Shield,
  'map-pin': MapPin,
  star: Star,
  feather: Feather,
  zap: Zap,
  globe: Globe,
  flag: Flag,
  key: Key,
  wind: Wind,
  check: Check,
};

export const IconGlyph: React.FC<{
  name?: string;
  size?: number;
  strokeWidth?: number;
}> = ({ name, size = 14, strokeWidth = 2 }) => {
  if (!name) return null;
  const Icon = ICON_MAP[name];
  if (!Icon) {
    // Allow short emoji or custom symbol
    return <span style={{ fontSize: size, lineHeight: 1 }}>{name}</span>;
  }
  return <Icon size={size} strokeWidth={strokeWidth} />;
};
