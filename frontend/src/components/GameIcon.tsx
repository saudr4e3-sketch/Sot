'use client'
// أيقونات SVG مرسومة (Lucide) بدل إيموجي الواجهات والأزرار.
import {
 Home, Bot, Users, Play, Bell, Eye, EyeOff, Trophy, Lightbulb, Timer,
 QrCode, Copy, Share2, Undo2, Trash2, Eraser, Brush, Shuffle, SkipForward,
 Check, X, Star, Flame, Target, Crown, Sparkles, Image as ImageIcon,
 MessageCircle, Settings, LogOut, ChevronLeft, Lock, Unlock, Zap, Heart,
} from 'lucide-react'

const ICONS: Record<string, any> = {
 home: Home, bot: Bot, users: Users, play: Play, bell: Bell, eye: Eye,
 eyeOff: EyeOff, trophy: Trophy, bulb: Lightbulb, timer: Timer, qr: QrCode,
 copy: Copy, share: Share2, undo: Undo2, trash: Trash2, eraser: Eraser,
 brush: Brush, shuffle: Shuffle, skip: SkipForward, check: Check, x: X,
 star: Star, flame: Flame, target: Target, crown: Crown, sparkles: Sparkles,
 image: ImageIcon, chat: MessageCircle, settings: Settings, exit: LogOut,
 back: ChevronLeft, lock: Lock, unlock: Unlock, zap: Zap, heart: Heart,
}

export default function GameIcon({ n, size = 20, className = '' }: { n: string; size?: number; className?: string }) {
 const C = ICONS[n] || Sparkles
 return <C size={size} strokeWidth={2.4} className={`inline-block shrink-0 align-[-4px] ${className}`} aria-hidden="true" />
}
