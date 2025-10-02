import { SignUp } from '@clerk/nextjs'

export default function Page() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
            Join Politix
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Create your account to start engaging with political discourse
          </p>
        </div>
        <div className="flex justify-center">
          <SignUp 
            appearance={{
              elements: {
                formButtonPrimary: 'bg-blue-600 hover:bg-blue-700 text-sm normal-case',
                card: 'shadow-lg',
                headerTitle: 'hidden',
                headerSubtitle: 'hidden',
                socialButtonsBlockButton: 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50',
                formFieldInput: 'border border-gray-300 rounded-md px-3 py-2',
                footerActionLink: 'text-blue-600 hover:text-blue-500'
              }
            }}
            redirectUrl="/"
          />
        </div>
      </div>
    </div>
  )
}
