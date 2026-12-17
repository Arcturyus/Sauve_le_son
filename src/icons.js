import {
  createElement, CalendarDays, ChevronDown, ChevronLeft, ChevronRight,
  Swords, CircleHelp, Heart, X, Play, Pause, SkipBack, SkipForward, Headphones,
  Volume2, Volume1, VolumeX, Check, ArrowRight, Trash2, ArrowUpRight, Undo2,
  ListMusic, Disc3, LoaderCircle, FileAudio, Download, Shuffle, Search,
} from 'lucide'

const icons = {
  calendar: CalendarDays, down: ChevronDown, left: ChevronLeft, right: ChevronRight,
  swords: Swords, help: CircleHelp, heart: Heart, close: X, play: Play, pause: Pause,
  prev: SkipBack, next: SkipForward, headphones: Headphones, sound: Volume2, low: Volume1,
  mute: VolumeX, check: Check, arrow: ArrowRight, trash: Trash2, link: ArrowUpRight,
  back: Undo2, list: ListMusic, disc: Disc3, loading: LoaderCircle, file: FileAudio, download: Download,
  shuffle: Shuffle, search: Search,
}
export function icon(name, size = 20) {
  const solid = ['play','pause','prev','next'].includes(name)
  return createElement(icons[name], {
    width: size, height: size, class: 'icon ' + name, 'aria-hidden': 'true',
    'stroke-width': solid ? 1.6 : 2.2, fill: solid ? 'currentColor' : 'none'
  }).outerHTML
}
