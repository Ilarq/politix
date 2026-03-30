import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

/** Feedback-only Formspree */
const FORMSPREE_FEEDBACK = 'https://formspree.io/f/movdbqae';
/** Reports / moderation — separate inbox */
const FORMSPREE_REPORTS = 'https://formspree.io/f/xrbypzqd';

/** Formspree rejects non-email strings (422 TYPE_EMAIL); clients sometimes send "anonymous". */
const normalizeEmailForFormspree = (email: unknown): string => {
  const raw = typeof email === 'string' ? email.trim() : '';
  if (!raw) return 'anonymous@example.com';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) return 'anonymous@example.com';
  return raw;
};

const getSupabaseClient = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) return null;
  return createClient(url, serviceRoleKey);
};

const forwardToFormspree = async (params: {
  endpoint?: string;
  email?: string;
  message: string;
  subject?: string;
}) => {
  const url = params.endpoint || FORMSPREE_FEEDBACK;
  const em = normalizeEmailForFormspree(params.email);
  const payload: Record<string, string> = {
    email: em,
    _replyto: em,
    message: params.message,
  };
  if (params.subject) {
    payload._subject = params.subject;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  let details = '';
  try {
    details = await response.text();
  } catch {
    details = '';
  }

  return {
    ok: response.ok,
    status: response.status,
    details,
  };
};

export async function POST(request: NextRequest) {
  try {
    const {
      type,
      targetId,
      reason,
      email,
      message,
      forwardToFormspree: shouldForwardToFormspree,
      formspreeEndpoint,
      content,
      username,
    } = await request.json();

    /** Default true so we always email Formspree unless the client explicitly sets `forwardToFormspree: false`. */
    const wantFormspree = shouldForwardToFormspree !== false;

    // Handle both report format and feedback format
    if (email && message && !type && !targetId && !reason) {
      let savedToDatabase = false;
      const supabase = getSupabaseClient();

      if (supabase) {
        // This is feedback format from settings page
        const { error } = await supabase
          .from('feedback_reports')
          .insert({
            type: 'feedback',
            target_id: 'general',
            reason: 'user_feedback',
            description: message,
            reporter_email: email,
            status: 'pending',
            created_at: new Date().toISOString()
          });

        if (error) {
          // Keep processing: Formspree is the primary destination.
        } else {
          savedToDatabase = true;
        }
      }

      let sentToFormspree = false;
      let formspreeStatus: number | null = null;
      let formspreeDetails = '';
      if (wantFormspree) {
        try {
          const formspreeResult = await forwardToFormspree({
            endpoint: formspreeEndpoint || FORMSPREE_FEEDBACK,
            email,
            message,
            subject: 'Politix feedback',
          });
          sentToFormspree = formspreeResult.ok;
          formspreeStatus = formspreeResult.status;
          formspreeDetails = formspreeResult.details;
        } catch {
          // handled below
        }
      }

      if (wantFormspree && !sentToFormspree) {
        return NextResponse.json(
          {
            error: 'Failed to submit feedback. Please try again.',
            formspreeStatus,
            formspreeDetails: formspreeDetails || undefined,
          },
          { status: 502 }
        );
      }

      if (!wantFormspree && !savedToDatabase) {
        return NextResponse.json(
          { error: 'Failed to submit feedback. Please try again.' },
          { status: 502 }
        );
      }

      return NextResponse.json({ 
        success: true, 
        message: 'Feedback submitted successfully.',
        reportId: `feedback-${Date.now()}`,
        sentToFormspree: wantFormspree ? sentToFormspree : false,
        savedToDatabase,
        formspreeStatus
      });
    }

    // Handle report format from discussions page
    if (!type || !targetId || !reason) {
      return NextResponse.json({ 
        error: 'Type, targetId, and reason are required' 
      }, { status: 400 });
    }

    let savedToDatabase = false;
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase
        .from('feedback_reports')
        .insert({
          type,
          target_id: targetId,
          reason,
          description: message || '',
          reporter_email: email || 'anonymous',
          status: 'pending',
          created_at: new Date().toISOString()
        });

      if (error) {
        // Keep processing: Formspree is the primary destination.
      } else {
        savedToDatabase = true;
      }
    }

    const reportId = `report-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;

    // Forward to Formspree (default on; see wantFormspree)
    let sentToFormspree = false;
    let formspreeStatus: number | null = null;
    let formspreeDetails = '';
    if (wantFormspree) {
      try {
        const reporter = normalizeEmailForFormspree(email);
        const reasonReadable = String(reason).replace(/_/g, ' ');
        const lines: string[] = [
          'POLITIX REPORT',
          `Reporter: ${reporter}`,
          `Type: ${type}`,
          `Target ID: ${targetId}`,
          `Why: ${reasonReadable}`,
          `Reported author / account: ${username || 'unknown'}`,
          '',
          'REPORTED CONTENT:',
          (content || '(none)').trim() || '(none)',
        ];
        if (message && String(message).trim()) {
          lines.push('', 'EXTRA NOTES FROM REPORTER:', String(message).trim());
        }
        lines.push('', `Submitted (UTC): ${new Date().toISOString()}`);
        const reportMessage = lines.join('\n');

        const formspreeResult = await forwardToFormspree({
          endpoint: formspreeEndpoint || FORMSPREE_REPORTS,
          email,
          message: reportMessage,
        });
        sentToFormspree = formspreeResult.ok;
        formspreeStatus = formspreeResult.status;
        formspreeDetails = formspreeResult.details;
      } catch {
        // handled below
      }
    }

    if (wantFormspree && !sentToFormspree) {
      return NextResponse.json(
        {
          error: 'Failed to submit report. Please try again.',
          formspreeStatus,
          formspreeDetails: formspreeDetails || undefined,
        },
        { status: 502 }
      );
    }

    if (!wantFormspree && !savedToDatabase) {
      return NextResponse.json(
        { error: 'Failed to submit report. Please try again.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Report submitted successfully.',
      reportId,
      type,
      targetId,
      reason,
      sentToFormspree: wantFormspree ? sentToFormspree : false,
      savedToDatabase,
      formspreeStatus
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

