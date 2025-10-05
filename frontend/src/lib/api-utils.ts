/**
 * Safely parse JSON response, handling cases where the response might be HTML/text
 */
export async function safeJsonParse(response: Response) {
  try {
    const contentType = response.headers.get('content-type');
    
    if (!response.ok) {
      // If response is not ok, try to get error message
      if (contentType && contentType.includes('application/json')) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
      } else {
        // If it's not JSON, get the text content for debugging
        const errorText = await response.text();
        console.error('Non-JSON error response:', errorText);
        throw new Error(`HTTP error! status: ${response.status}`);
      }
    }
    
    // Check if the response is actually JSON
    if (contentType && contentType.includes('application/json')) {
      return await response.json();
    } else {
      // If it's not JSON, log the content and throw an error
      const textContent = await response.text();
      console.error('Expected JSON but received:', textContent);
      throw new Error('Received non-JSON response from server');
    }
  } catch (error) {
    if (error instanceof SyntaxError) {
      // This is likely the "Unexpected token" error
      console.error('JSON parsing error - server likely returned HTML/text instead of JSON');
      throw new Error('Server returned invalid JSON response');
    }
    throw error;
  }
}

/**
 * Fetch with safe JSON parsing
 */
export async function safeFetch(url: string, options?: RequestInit) {
  const response = await fetch(url, options);
  return safeJsonParse(response);
}

