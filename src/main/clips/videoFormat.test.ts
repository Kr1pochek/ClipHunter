import { describe, expect, it } from 'vitest';
import { getVideoTarget, videoFilterArguments } from './videoFormat';

describe('video format presets', () => {
  it('maps platform presets to exact output dimensions', () => {
    expect(getVideoTarget('vertical')).toEqual({ width: 1080, height: 1920 });
    expect(getVideoTarget('portrait')).toEqual({ width: 1080, height: 1350 });
    expect(getVideoTarget('square')).toEqual({ width: 1080, height: 1080 });
    expect(getVideoTarget('landscape')).toEqual({ width: 1920, height: 1080 });
    expect(getVideoTarget('original')).toBeUndefined();
  });

  it('uses a real blurred background or center crop', () => {
    expect(videoFilterArguments('vertical', 'blur').join(' ')).toContain('gblur');
    expect(videoFilterArguments('vertical', 'blur')).toContain('[v]');
    expect(videoFilterArguments('vertical', 'crop').join(' ')).toContain('crop=1080:1920');
  });
});
