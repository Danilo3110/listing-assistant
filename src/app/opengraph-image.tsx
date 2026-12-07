import { ImageResponse } from 'next/og';
import { sr } from '@/i18n/messages/sr';
import { logoSvg } from '@/lib/logo';
import { SITE_NAME, SITE_URL } from '@/lib/site';

// The picture a shared link shows in messengers and on social sites. Serbian, like the manifest:
// the links go to KupujemProdajem sellers.

/* eslint-disable @next/next/no-img-element -- drawn into a PNG, where next/image doesn't apply */

export const alt = `${SITE_NAME} – ${sr.meta.title}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const PAPER = '#f4f3ef';
const INK = '#191d1b';
const MUTED = '#5f6763';
const PRIMARY = '#1e5a48';
const ACCENT = '#c85a24';

/** Manrope, as in the app, cut down to the letters drawn. */
async function manrope(weight: 600 | 800, text: string) {
  const css = await fetch(
    `https://fonts.googleapis.com/css2?family=Manrope:wght@${weight}&text=${encodeURIComponent(text)}`,
  ).then((response) => response.text());
  const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
  if (!url) throw new Error('No font file in the stylesheet');
  const data = await fetch(url).then((response) => response.arrayBuffer());
  return { name: 'Manrope', data, weight, style: 'normal' as const };
}

function svgImage(svg: string) {
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

export default async function OpengraphImage() {
  const host = new URL(SITE_URL).host;
  // Without a network the image still renders, in the font Next.js ships with.
  const fonts = await Promise.all([
    manrope(800, SITE_NAME + sr.meta.title),
    manrope(600, host),
  ]).catch(() => undefined);

  return new ImageResponse(
    <div style={{ display: 'flex', width: '100%', height: '100%', background: PAPER }}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          flex: 1,
          padding: '72px 64px 64px 80px',
          fontFamily: 'Manrope',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
          <img src={svgImage(logoSvg({ radius: 114 }))} width={76} height={76} alt="" />
          <span style={{ fontSize: 40, fontWeight: 800, color: INK }}>{SITE_NAME}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>
          <div style={{ width: 88, height: 8, borderRadius: 4, background: ACCENT }} />
          <div
            style={{
              fontSize: 84,
              fontWeight: 800,
              lineHeight: 1.04,
              letterSpacing: -2,
              color: INK,
            }}
          >
            {sr.meta.title}
          </div>
        </div>
        <div style={{ fontSize: 30, fontWeight: 600, color: MUTED }}>{host}</div>
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 400,
          background: PRIMARY,
        }}
      >
        <img src={svgImage(logoSvg())} width={400} height={400} alt="" />
      </div>
    </div>,
    { ...size, fonts },
  );
}
