import { describe, expect, it } from 'vitest';
import { OPUS_MAX_AVERAGE_BITRATE, withStereoOpus } from './opus';

const answer = [
  'v=0',
  'm=audio 9 UDP/TLS/RTP/SAVPF 111 63',
  'a=rtpmap:111 opus/48000/2',
  'a=fmtp:111 minptime=10;useinbandfec=1',
  'a=rtpmap:63 red/48000/2',
  'a=fmtp:63 111/111',
  'm=video 9 UDP/TLS/RTP/SAVPF 98',
  'a=rtpmap:98 VP9/90000',
  'a=fmtp:98 profile-id=0',
  '',
].join('\r\n');

describe('withStereoOpus', () => {
  it('asks for stereo and a music bitrate on the Opus line only', () => {
    const result = withStereoOpus(answer);
    expect(result).toContain(
      `a=fmtp:111 minptime=10;useinbandfec=1;stereo=1;maxaveragebitrate=${OPUS_MAX_AVERAGE_BITRATE}\r\n`,
    );
    expect(result).toContain('a=fmtp:63 111/111\r\n');
    expect(result).toContain('a=fmtp:98 profile-id=0\r\n');
  });

  it('replaces values the answer already had', () => {
    const result = withStereoOpus(
      answer.replace('useinbandfec=1', 'useinbandfec=1;stereo=0;maxaveragebitrate=20000'),
    );
    expect(result).toContain(
      `a=fmtp:111 minptime=10;useinbandfec=1;stereo=1;maxaveragebitrate=${OPUS_MAX_AVERAGE_BITRATE}\r\n`,
    );
  });

  it('leaves an answer without Opus unchanged', () => {
    const videoOnly = 'v=0\r\nm=video 9 UDP/TLS/RTP/SAVPF 98\r\na=rtpmap:98 VP9/90000\r\n';
    expect(withStereoOpus(videoOnly)).toBe(videoOnly);
  });
});
