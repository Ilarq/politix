"use client";
import { useAuth, useUser, UserButton, SignInButton, SignUpButton } from '@clerk/nextjs';

export default function SimpleAuthTest() {
  const { isSignedIn, isLoaded } = useAuth();
  const { user } = useUser();

  if (!isLoaded) {
    return <div>Loading Clerk...</div>;
  }

  return (
    <div className="p-8 space-y-4">
      <h1 className="text-2xl font-bold">Simple Auth Test</h1>
      
      <div className="space-y-2">
        <p><strong>Is Loaded:</strong> {isLoaded ? 'Yes' : 'No'}</p>
        <p><strong>Is Signed In:</strong> {isSignedIn ? 'Yes' : 'No'}</p>
        <p><strong>User:</strong> {user ? user.emailAddresses[0]?.emailAddress : 'None'}</p>
      </div>

      <div className="space-y-4">
        <div className="border p-4 rounded">
          <h2 className="text-lg font-semibold mb-2">Sign In Button:</h2>
          <SignInButton mode="modal">
            <button 
              className="bg-blue-500 text-white px-4 py-2 rounded"
              aria-describedby="signin-description"
            >
              Sign In
            </button>
          </SignInButton>
          <div id="signin-description" className="sr-only">
            Opens sign in modal dialog
          </div>
        </div>

        <div className="border p-4 rounded">
          <h2 className="text-lg font-semibold mb-2">Sign Up Button:</h2>
          <SignUpButton mode="modal">
            <button 
              className="bg-green-500 text-white px-4 py-2 rounded"
              aria-describedby="signup-description"
            >
              Sign Up
            </button>
          </SignUpButton>
          <div id="signup-description" className="sr-only">
            Opens sign up modal dialog
          </div>
        </div>

        <div className="border p-4 rounded">
          <h2 className="text-lg font-semibold mb-2">UserButton:</h2>
          <UserButton />
        </div>
      </div>
    </div>
  );
}
