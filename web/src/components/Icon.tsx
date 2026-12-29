/* Ikon Lucide dengan ukuran dan ketebalan garis prototipe (kelas .i). */
import {
  ArrowLeft, ArrowRight, ArrowUp, Award, Briefcase, Building2, Calculator, Calendar, Check, ChevronDown, ChevronRight,
  CircleAlert, CircleCheck, Copy, Download, EllipsisVertical, Expand, Eye, FileBadge, FileCheck, FileDown, FileImage, FileText, FileUp, Files, FolderOpen, GraduationCap, IdCard, Image, Info,
  Landmark, LayoutTemplate, Link, List, LoaderCircle, Menu, Minus, MonitorSmartphone, Palette, PenLine, Pencil, Plus, QrCode, Receipt,
  LayoutGrid, Stamp, LockKeyhole, LockKeyholeOpen, FileArchive, Images, ListChecks, Undo2, Redo2, ReceiptText, RotateCcw, Save, Search, Share2, ShieldCheck, ShoppingBag, Shrink, Smartphone, Aperture, AudioLines, Clapperboard, Scissors, Scaling, SquareUserRound, RotateCw, SpellCheck, Trash2, Truck, Upload, UserRound, X, ZoomIn, ZoomOut,
  type LucideIcon,
} from 'lucide-react';

const MAP = {
  'arrow-left': ArrowLeft, 'arrow-right': ArrowRight, 'arrow-up': ArrowUp, award: Award, briefcase: Briefcase, 'building-2': Building2,
  calculator: Calculator, calendar: Calendar, check: Check, 'chevron-down': ChevronDown, 'chevron-right': ChevronRight,
  'circle-alert': CircleAlert, 'circle-check': CircleCheck, copy: Copy, download: Download, 'ellipsis-vertical': EllipsisVertical, expand: Expand, eye: Eye, 'file-badge': FileBadge,
  'file-check': FileCheck, 'file-down': FileDown, 'file-image': FileImage, 'file-text': FileText, 'file-up': FileUp, files: Files, 'folder-open': FolderOpen, 'graduation-cap': GraduationCap, 'id-card': IdCard, image: Image, info: Info,
  landmark: Landmark, 'layout-template': LayoutTemplate, link: Link, list: List, 'loader-circle': LoaderCircle, menu: Menu, minus: Minus,
  'monitor-smartphone': MonitorSmartphone, palette: Palette, 'pen-line': PenLine, pencil: Pencil, plus: Plus, 'qr-code': QrCode, receipt: Receipt,
  'receipt-text': ReceiptText, 'rotate-ccw': RotateCcw, save: Save, search: Search, 'share-2': Share2, 'shield-check': ShieldCheck,
  'shopping-bag': ShoppingBag, shrink: Shrink, smartphone: Smartphone, aperture: Aperture, 'audio-lines': AudioLines, clapperboard: Clapperboard, scissors: Scissors, scaling: Scaling, 'square-user-round': SquareUserRound, 'rotate-cw': RotateCw, 'spell-check': SpellCheck, 'trash-2': Trash2, truck: Truck, upload: Upload, 'user-round': UserRound, x: X,
  stamp: Stamp, 'lock-keyhole': LockKeyhole, 'lock-keyhole-open': LockKeyholeOpen, 'file-archive': FileArchive, 'layout-grid': LayoutGrid, images: Images, 'list-checks': ListChecks, 'undo-2': Undo2, 'redo-2': Redo2,
  'zoom-in': ZoomIn, 'zoom-out': ZoomOut,
} satisfies Record<string, LucideIcon>;

export type IconKey = keyof typeof MAP;

export function Icon({ name, className = '' }: { name: IconKey; className?: string }) {
  const C = MAP[name];
  return <C className={`i ${className}`.trim()} strokeWidth={1.75} aria-hidden="true" focusable="false" />;
}
