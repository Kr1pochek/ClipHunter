import type { ContentType } from '../../../shared/types';

export interface ContentPreset {
  semanticKeywords: string[];
  speechWeight: number;
  audioWeight: number;
  sceneWeight: number;
  semanticWeight: number;
}

const COMMON_EMOTIONAL = ['невероятно', 'невозможно', 'смотри', 'вау', 'wow', 'insane', 'amazing', 'what', 'победа', 'проиграли'];
const DOTA = ['gg', 'roshan', 'rosh', 'rampage', 'ultra kill', 'triple kill', 'buyback', 'throne', 'teamfight', 'team wipe', 'comeback', 'bkb', 'aegis', 'рошан', 'рампага', 'байбек', 'трон', 'эгида'];

export function getContentPreset(type: ContentType): ContentPreset {
  if (type === 'dota2') return { semanticKeywords: [...COMMON_EMOTIONAL, ...DOTA], speechWeight: 0.20, audioWeight: 0.27, sceneWeight: 0.20, semanticWeight: 0.33 };
  if (type === 'gaming') return { semanticKeywords: COMMON_EMOTIONAL, speechWeight: 0.20, audioWeight: 0.30, sceneWeight: 0.22, semanticWeight: 0.28 };
  if (type === 'podcast' || type === 'interview') return { semanticKeywords: COMMON_EMOTIONAL, speechWeight: 0.30, audioWeight: 0.12, sceneWeight: 0.08, semanticWeight: 0.50 };
  return { semanticKeywords: [...COMMON_EMOTIONAL, ...DOTA], speechWeight: 0.20, audioWeight: 0.25, sceneWeight: 0.15, semanticWeight: 0.40 };
}
