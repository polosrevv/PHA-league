// Lightweight health check for Render (avoids hitting external Roblox avatar APIs).
import { NextResponse } from 'next/server';
import { readDB } from '@/data/store';

export async function GET() {
  try {
    await readDB();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Health check failed:', error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
