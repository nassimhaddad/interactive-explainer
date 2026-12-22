// OpenAI Realtime API as a text-to-speech voice. Only the text passed to speak() and the voice instructions are sent.
import WebSocket from 'ws';

export const RATE = 24000; // audio/pcm: 24 kHz, 16-bit signed little-endian, mono

export function wav(pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/** For comparing what was said with what was asked: letters and digits of any script. */
export const words = s => s.normalize('NFC').toLowerCase().replace(/[’']/g, "'").replace(/[^\p{L}\p{M}\p{N}' ]+/gu, ' ').trim().split(/\s+/);

/** One line, one fresh session: returns {pcm, transcript}. */
export function speak(key, {model, voice, instructions}, text) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`wss://api.openai.com/v1/realtime?model=${encodeURIComponent(model)}`, {
      headers: {Authorization: `Bearer ${key}`},
    });
    const audio = [];
    let transcript = '';
    const timer = setTimeout(() => { ws.terminate(); reject(new Error('timed out after 60 s')); }, 60000);
    const done = (err, value) => { clearTimeout(timer); ws.close(); err ? reject(err) : resolve(value); };
    const send = ev => ws.send(JSON.stringify(ev));
    ws.on('error', e => done(e));
    ws.on('unexpected-response', (_req, res) => done(new Error(`HTTP ${res.statusCode} on connect`)));
    ws.on('message', raw => {
      const ev = JSON.parse(raw.toString());
      switch (ev.type) {
        case 'session.created':
          send({type: 'session.update', session: {
            type: 'realtime', output_modalities: ['audio'], instructions,
            audio: {output: {format: {type: 'audio/pcm', rate: RATE}, voice}},
          }});
          break;
        case 'session.updated':
          send({type: 'conversation.item.create', item: {type: 'message', role: 'user', content: [{type: 'input_text', text}]}});
          send({type: 'response.create', response: {output_modalities: ['audio']}});
          break;
        case 'response.output_audio.delta':
          audio.push(Buffer.from(ev.delta, 'base64'));
          break;
        case 'response.output_audio_transcript.delta':
          transcript += ev.delta;
          break;
        case 'response.done': {
          const status = ev.response?.status;
          if (status !== 'completed') return done(new Error(`response ${status}: ${JSON.stringify(ev.response?.status_details ?? {})}`));
          return done(null, {pcm: Buffer.concat(audio), transcript});
        }
        case 'error':
          return done(new Error(`API error: ${ev.error?.message ?? JSON.stringify(ev.error)}`));
      }
    });
  });
}

