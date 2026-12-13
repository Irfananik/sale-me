import { NextResponse } from 'next/server';
import { ensureSeedData } from '@/lib/seed';

export async function GET() {
  try {
    const result = await ensureSeedData();
    return NextResponse.json({
      status: 'ok',
      ...result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to seed database';
    return NextResponse.json({ status: 'error', message }, { status: 500 });
  }
}