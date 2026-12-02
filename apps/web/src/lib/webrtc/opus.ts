// Opus in WebRTC defaults to mono at a bitrate made for voice. Presentation sound is often
// music, so the host reads the viewer's answer as if it asked for stereo at a higher bitrate.
export const OPUS_MAX_AVERAGE_BITRATE = 96_000;

export function withStereoOpus(sdp: string): string {
  const payloadTypes = [...sdp.matchAll(/^a=rtpmap:(\d+) opus\/48000\/2\r?$/gim)].map(
    (match) => match[1],
  );
  let result = sdp;
  for (const payloadType of payloadTypes) {
    result = result.replace(
      new RegExp(`^(a=fmtp:${payloadType} )(.*?)(\\r?)$`, 'm'),
      (_line, prefix: string, params: string, cr: string) => {
        const kept = params
          .split(';')
          .map((param) => param.trim())
          .filter((param) => param && !/^(stereo|maxaveragebitrate)=/i.test(param));
        kept.push('stereo=1', `maxaveragebitrate=${OPUS_MAX_AVERAGE_BITRATE}`);
        return `${prefix}${kept.join(';')}${cr}`;
      },
    );
  }
  return result;
}
