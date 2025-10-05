import { NextRequest, NextResponse } from 'next/server';

export async function DELETE(
  request: NextRequest,
  { params }: { params: { discussionId: string } }
) {
  try {
    const { discussionId } = params;

    console.log(`Deleting discussion: ${discussionId}`);

    // In a real application, you would delete from database here.
    // For now, we'll just return a success response.

    return NextResponse.json({ 
      success: true, 
      message: 'Discussion deleted successfully.',
      discussionId
    });
  } catch (error) {
    console.error('Error deleting discussion:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

