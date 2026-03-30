'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle } from 'lucide-react';
import { sanitizeReportReturnTo, reportBackLabel } from '@/lib/report-return-to';

export default function ReportThankYouPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const returnTo = sanitizeReportReturnTo(searchParams.get('returnTo'));
  const fallbackPath = '/discussions';

  const handleReturn = () => {
    if (returnTo) {
      router.push(returnTo);
    } else {
      router.push(fallbackPath);
    }
  };

  const destinationHint = returnTo ? reportBackLabel(returnTo) : 'Back to Discussions';

  return (
    <div className="container mx-auto py-12 px-4 max-w-lg">
      <Card className="border-green-100 shadow-md">
        <CardHeader className="text-center pb-2">
          <CheckCircle className="h-14 w-14 text-green-600 mx-auto mb-3" aria-hidden />
          <CardTitle className="text-2xl font-semibold text-gray-900">
            Thank you for keeping our community safe
          </CardTitle>
        </CardHeader>
        <CardContent className="text-center space-y-6 pt-2">
          <p className="text-gray-700 leading-relaxed">
            Your report was submitted successfully. Our team will review it and take action when
            needed. Reports like yours help everyone have a better experience here.
          </p>
          <div className="flex flex-col items-center gap-2">
            <Button type="button" variant="submit" className="min-w-[200px]" onClick={handleReturn}>
              Return
            </Button>
            <p className="text-xs text-muted-foreground">{destinationHint}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
