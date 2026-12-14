import schedule from '@material-symbols/svg-300/outlined/schedule.svg?raw'
import chevronLeft from '@material-symbols/svg-300/outlined/chevron_left.svg?raw'
import chevronRight from '@material-symbols/svg-300/outlined/chevron_right.svg?raw'
import playArrow from '@material-symbols/svg-300/outlined/play_arrow.svg?raw'
import recordVoiceOver from '@material-symbols/svg-300/outlined/record_voice_over.svg?raw'
import edit from '@material-symbols/svg-300/outlined/edit.svg?raw'
import contentCopy from '@material-symbols/svg-300/outlined/content_copy.svg?raw'
import history from '@material-symbols/svg-300/outlined/history.svg?raw'
import today from '@material-symbols/svg-300/outlined/today.svg?raw'
import frontHand from '@material-symbols/svg-300/outlined/front_hand.svg?raw'
import visibilityOff from '@material-symbols/svg-300/outlined/visibility_off.svg?raw'
import visibility from '@material-symbols/svg-300/outlined/visibility.svg?raw'
import merge from '@material-symbols/svg-300/outlined/merge.svg?raw'
import viewKanban from '@material-symbols/svg-300/outlined/view_kanban.svg?raw'
import linkOff from '@material-symbols/svg-300/outlined/link_off.svg?raw'
import info from '@material-symbols/svg-300/outlined/info.svg?raw'
import arrowBack from '@material-symbols/svg-300/outlined/arrow_back.svg?raw'
import timer from '@material-symbols/svg-300/outlined/timer.svg?raw'
import starShine from '@material-symbols/svg-300/outlined/star_shine.svg?raw'
import folder from '@material-symbols/svg-300/outlined/folder.svg?raw'
import callSplit from '@material-symbols/svg-300/outlined/call_split.svg?raw'
import terminal from '@material-symbols/svg-300/outlined/terminal.svg?raw'
import eventBusy from '@material-symbols/svg-300/outlined/event_busy.svg?raw'
import check from '@material-symbols/svg-300/outlined/check.svg?raw'
import restartAlt from '@material-symbols/svg-300/outlined/restart_alt.svg?raw'
import error from '@material-symbols/svg-300/outlined/error.svg?raw'
import openInNew from '@material-symbols/svg-300/outlined/open_in_new.svg?raw'
import pause from '@material-symbols/svg-300/outlined/pause.svg?raw'

const ICON_SOURCES = {
  schedule,
  chevron_left: chevronLeft,
  chevron_right: chevronRight,
  play_arrow: playArrow,
  record_voice_over: recordVoiceOver,
  edit,
  content_copy: contentCopy,
  history,
  today,
  front_hand: frontHand,
  visibility_off: visibilityOff,
  visibility,
  merge,
  view_kanban: viewKanban,
  link_off: linkOff,
  info,
  arrow_back: arrowBack,
  timer,
  star_shine: starShine,
  folder,
  call_split: callSplit,
  terminal,
  event_busy: eventBusy,
  check,
  restart_alt: restartAlt,
  error,
  open_in_new: openInNew,
  pause,
}

export type IconName = keyof typeof ICON_SOURCES

const PATH_DATA = /\sd="([^"]+)"/g

export const iconPaths = (name: IconName): string[] => [...ICON_SOURCES[name].matchAll(PATH_DATA)].map((match) => match[1] ?? '')
