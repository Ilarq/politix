"use client";
import { useAuthSafe, useUserSafe } from '@/hooks/use-auth-safe';
import { UserButton } from '@clerk/nextjs';

export default function DebugAuth() {
  const { isSignedIn, isLoaded } = useAuthSafe();
  const { user } = useUserSafe();

  return (
    <div className="p-8 space-y-4">
      <h1 className="text-2xl font-bold">Debug Authentication</h1>
      
      <div className="space-y-2">
        <p><strong>Clerk Publishable Key:</strong> {process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? 'Set' : 'Missing'}</p>
        <p><strong>Is Loaded:</strong> {isLoaded ? 'Yes' : 'No'}</p>
        <p><strong>Is Signed In:</strong> {isSignedIn ? 'Yes' : 'No'}</p>
      </div>

      <div className="border p-4 rounded">
        <h2 className="text-lg font-semibold mb-2">UserButton Test:</h2>
        {process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? (
          <UserButton 
            afterSignOutUrl="/"
            appearance={{
              elements: {
                userButtonTrigger: "w-12 h-12",
                userButtonAvatarBox: "w-12 h-12",
                userButtonAvatar: "w-12 h-12"
              }
            }}
          />
        ) : (
          <p className="text-gray-600">Clerk UserButton not available (no Clerk keys configured)</p>
        )}
      </div>

      {user && (
        <div className="border p-4 rounded">
          <h2 className="text-lg font-semibold mb-2">User Info:</h2>
          <p><strong>ID:</strong> {user.id}</p>
          <p><strong>Email:</strong> {user.emailAddresses[0]?.emailAddress}</p>
          <p><strong>Name:</strong> {user.firstName} {user.lastName}</p>
          <p><strong>Image URL:</strong> {user.imageUrl || 'None'}</p>
          {user.imageUrl && (
            <img src={user.imageUrl} alt="Profile" className="w-20 h-20 rounded-full mt-2" />
          )}
        </div>
      )}
    </div>
  );
}
