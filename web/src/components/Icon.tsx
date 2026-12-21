/* Ikon Lucide dengan ukuran dan ketebalan garis prototipe (kelas .i). */
import {
  ArrowLeft, ArrowRight, ArrowUp, Award, Briefcase, Building2, Calculator, Calendar, Check, ChevronDown, ChevronRight,
  CircleAlert, CircleCheck, Download, Expand, Eye, FileBadge, FileCheck, FileText, GraduationCap, IdCard, Image, Info,
  Landmark, LayoutTemplate, List, LoaderCircle, Menu, Minus, MonitorSmartphone, Palette, PenLine, Pencil, Plus, Receipt,
  ReceiptText, RotateCcw, Save, Search, ShieldCheck, ShoppingBag, Shrink, Trash2, Truck, Upload, UserRound, X, ZoomIn, ZoomOut,
  type LucideIcon,
} from 'lucide-react';

const MAP = {
  'arrow-left': ArrowLeft, 'arrow-right': ArrowRight, 'arrow-up': ArrowUp, award: Award, briefcase: Briefcase, 'building-2': Building2,
  calculator: Calculator, calendar: Calendar, check: Check, 'chevron-down': ChevronDown, 'chevron-right': ChevronRight,
  'circle-alert': CircleAlert, 'circle-check': CircleCheck, download: Download, expand: Expand, eye: Eye, 'file-badge': FileBadge,
  'file-check': FileCheck, 'file-text': FileText, 'graduation-cap': GraduationCap, 'id-card': IdCard, image: Image, info: Info,
  landmark: Landmark, 'layout-template': LayoutTemplate, list: List, 'loader-circle': LoaderCircle, menu: Menu, minus: Minus,
  'monitor-smartphone': MonitorSmartphone, palette: Palette, 'pen-line': PenLine, pencil: Pencil, plus: Plus, receipt: Receipt,
  'receipt-text': ReceiptText, 'rotate-ccw': RotateCcw, save: Save, search: Search, 'shield-check': ShieldCheck,
  'shopping-bag': ShoppingBag, shrink: Shrink, 'trash-2': Trash2, truck: Truck, upload: Upload, 'user-round': UserRound, x: X,
  'zoom-in': ZoomIn, 'zoom-out': ZoomOut,
} satisfies Record<string, LucideIcon>;

export type IconKey = keyof typeof MAP;

export function Icon({ name, className = '' }: { name: IconKey; className?: string }) {
  const C = MAP[name];
  return <C className={`i ${className}`.trim()} strokeWidth={1.75} aria-hidden="true" focusable="false" />;
}
