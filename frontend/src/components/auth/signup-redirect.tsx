"use client";

import { useAuthSafe } from '@/hooks/use-auth-safe';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowRight, Users, MessageSquare, TrendingUp } from 'lucide-react';
import Script from 'next/script';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

declare global {
  interface Window {
    VANTA: any;
  }
}

export function SignupRedirect() {
  const { isSignedIn, isLoaded } = useAuthSafe();
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);

  // Ensure we're on the client side before checking auth state
  useEffect(() => {
    setIsClient(true);
  }, []);

  // If user is signed in, redirect to home
  useEffect(() => {
    if (isClient && isLoaded && isSignedIn) {
      router.push('/');
    }
  }, [isClient, isLoaded, isSignedIn, router]);

  // Show loading while checking auth status or until client-side hydration
  if (!isLoaded || !isClient) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="3xl" />
      </div>
    );
  }

  // If signed in, don't render anything (will redirect)
  if (isSignedIn) {
    return null;
  }

  // No need for waves effect anymore - using video background

  const handleSignUp = () => {
    // Direct redirect to sign-up page instead of modal
    router.push('/sign-up');
  };

  const handleContinueAsGuest = () => {
    // Redirect to home page as guest
    router.push('/');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative">
      {/* Video Background */}
      <div className="absolute inset-0 w-full h-full z-0">
        <video
          autoPlay
          muted
          loop
          playsInline
          className="w-full h-full object-cover"
        >
          <source src="/videos/background.mp4" type="video/mp4" />
          {/* Fallback background if video doesn't load */}
          <div className="absolute inset-0 bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900"></div>
        </video>
      </div>
      
      {/* Content */}
      <div className="relative z-10 w-full max-w-2xl">
        <Card className="w-full shadow-2xl border-0 bg-white/95 backdrop-blur-sm">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl font-bold text-gray-900 mb-2">
            Welcome to Politix
          </CardTitle>
          <CardDescription className="text-lg text-gray-600">
            Join the conversation about politics, policy, and current events
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Features */}
          <div className="grid md:grid-cols-3 gap-4 mb-8">
            <div className="text-center p-4 rounded-lg bg-blue-50">
              <Users className="h-8 w-8 text-blue-600 mx-auto mb-2" />
              <h3 className="font-semibold text-gray-900">Live Debates</h3>
              <p className="text-sm text-gray-600">Participate in real-time political discussions</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-green-50">
              <MessageSquare className="h-8 w-8 text-green-600 mx-auto mb-2" />
              <h3 className="font-semibold text-gray-900">Community</h3>
              <p className="text-sm text-gray-600">Connect with like-minded individuals</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-purple-50">
              <TrendingUp className="h-8 w-8 text-purple-600 mx-auto mb-2" />
              <h3 className="font-semibold text-gray-900">Real-time Data</h3>
              <p className="text-sm text-gray-600">Track approval ratings and trends</p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-4">
            <Button 
              onClick={handleSignUp}
              className="w-full h-12 text-lg font-semibold text-black border-2 border-primary-foreground hover:shadow-md transition-all duration-200"
              size="lg"
            >
              Sign Up to Join the Discussion
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </div>

          {/* Guest Option */}
          <div className="text-center pt-4 border-t">
            <Button 
              onClick={handleContinueAsGuest}
              variant="outline"
              className="w-full h-10 text-base font-medium text-gray-700 border-gray-300 hover:bg-gray-50 transition-all duration-200"
            >
              Continue as Guest (Limited Access)
            </Button>
            <p className="text-xs text-gray-500 mt-2">Browse content freely, but sign up to vote, comment, and join discussions</p>
          </div>
        </CardContent>
        </Card>
      </div>
      
      {/* Scripts for animated background */}
    </div>
  );
}
