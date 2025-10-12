import { UserProfile } from '@clerk/nextjs';

export default function UserProfilePage() {
  // Check if Clerk is configured
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="max-w-4xl w-full">
          <div className="bg-white p-8 rounded-lg shadow-lg text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">User Profile</h2>
            <p className="text-gray-600">Clerk authentication is not configured for development.</p>
            <p className="text-sm text-gray-500 mt-2">Please configure Clerk keys to enable user profiles.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50">
      <div className="max-w-4xl w-full">
        <UserProfile />
      </div>
    </div>
  );
}
