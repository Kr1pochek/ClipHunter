import type { SubtitleMode, SubtitleStyle } from '../../shared/types';
import type { SubtitleCue } from './subtitleGenerator';
import { assStyle, type VideoSize } from './subtitleStyles';

function assTime(seconds: number): string {
  const cs = Math.max(0, Math.round(seconds * 100));
  return `${Math.floor(cs / 360000)}:${String(Math.floor(cs % 360000 / 6000)).padStart(2, '0')}:${String(Math.floor(cs % 6000 / 100)).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
}

function escapeText(text: string): string { return text.replace(/\\/g, '＼').replace(/[{}]/g, '').replace(/\r?\n/g, '\\N'); }

function karaokeText(cue: SubtitleCue): string {
  if (!cue.words?.length) return escapeText(cue.text);
  return cue.words.map((word) => `{\\kf${Math.max(1, Math.round((word.end - word.start) * 100))}}${escapeText(word.text)}`).join(' ');
}

export function generateAss(cues: SubtitleCue[], mode: SubtitleMode, style: SubtitleStyle, size: VideoSize): string {
  const header = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${size.videoWidth}\nPlayResY: ${size.videoHeight}\nScaledBorderAndShadow: yes\nWrapStyle: 0\n\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\n${assStyle(style, size)}\n\n[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n`;
  const lines = cues.map((cue) => {
    const text = mode === 'wordHighlight' ? karaokeText(cue) : escapeText(mode === 'dynamic' ? cue.text.toLocaleUpperCase() : cue.text);
    return `Dialogue: 0,${assTime(cue.start)},${assTime(cue.end)},Default,,0,0,0,,${text}`;
  });
  return `${header}${lines.join('\n')}\n`;
}
