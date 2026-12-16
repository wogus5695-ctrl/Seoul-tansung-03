import { NextResponse } from 'next/server';
import { generateRobotsTxt } from '../../lib/seo/indexing-engine';

export async function GET() {
  const content = generateRobotsTxt();

  return new NextResponse(content, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    },
  });
}
