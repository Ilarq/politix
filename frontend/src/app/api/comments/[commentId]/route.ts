import { NextRequest, NextResponse } from 'next/server';

export async function DELETE(
  request: NextRequest,
  { params }: { params: { commentId: string } }
) {
  try {
    const { commentId } = params;

    console.log(`Deleting comment: ${commentId}`);

    // In a real application, you would delete from database here.
    // For now, we'll just return a success response.

    return NextResponse.json({ 
      success: true, 
      message: 'Comment deleted successfully.',
      commentId
    });
  } catch (error) {
    console.error('Error deleting comment:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

