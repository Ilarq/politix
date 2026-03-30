"use client";
import { useAuthSafe, useUserSafe } from '@/hooks/use-auth-safe';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

export default function TestAuth() {
  const { isSignedIn, isLoaded } = useAuthSafe();
  const { user } = useUserSafe();

  if (!isLoaded) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-8">
        <LoadingSpinner size="lg" />
        <p className="text-muted-foreground text-sm">Loading...</p>
      </div>
    );
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Authentication Test</h1>
      <div className="space-y-4">
        <p><strong>Is Loaded:</strong> {isLoaded ? 'Yes' : 'No'}</p>
        <p><strong>Is Signed In:</strong> {isSignedIn ? 'Yes' : 'No'}</p>
        {user && (
          <>
            <p><strong>User ID:</strong> {user.id}</p>
            <p><strong>Email:</strong> {user.emailAddresses[0]?.emailAddress}</p>
            <p><strong>First Name:</strong> {user.firstName}</p>
            <p><strong>Last Name:</strong> {user.lastName}</p>
            <p><strong>Profile Image:</strong> {user.imageUrl ? 'Yes' : 'No'}</p>
            {user.imageUrl && (
              <img src={user.imageUrl} alt="Profile" className="w-20 h-20 rounded-full" />
            )}
          </>
        )}
      </div>
    </div>
  );
}
