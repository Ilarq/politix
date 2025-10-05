export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <h1 className="text-4xl font-bold text-gray-900 dark:text-white">404</h1>
      <p className="text-gray-600 dark:text-gray-400 mt-2">Page not found</p>
      <a href="/" className="mt-4 text-blue-600 hover:text-blue-800">
        Go back home
      </a>
    </div>
  )
}

