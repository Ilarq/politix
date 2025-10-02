"use client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { BackButton } from '@/components/ui/back-button';
import { ExternalLink, Palette, Code, Database, Shield, Globe } from 'lucide-react';

export default function CreditsPage() {
  return (
    <div className="min-h-screen bg-background">
      <BackButton />
      
      <div className="container mx-auto px-4 py-8 pt-20">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-foreground mb-4">Credits & Attribution</h1>
            <p className="text-lg text-muted-foreground">
              We acknowledge and thank all the creators, services, and resources that make Politix possible.
            </p>
          </div>

          <div className="space-y-6">
            {/* Visual Assets */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Palette className="h-5 w-5" />
                  Visual Assets & Graphics
                </CardTitle>
                <CardDescription>
                  Icons, illustrations, and visual elements used throughout the platform
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h3 className="font-semibold">Freepik</h3>
                    <p className="text-sm text-muted-foreground">
                      Background videos, illustrations, and graphic elements
                    </p>
                    <div className="flex gap-2 mt-2">
                      <Badge variant="secondary">Video Assets</Badge>
                      <Badge variant="secondary">Graphics</Badge>
                    </div>
                  </div>
                  <a 
                    href="https://www.freepik.com" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-primary hover:text-primary/80 transition-colors"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>

                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h3 className="font-semibold">Lucide React</h3>
                    <p className="text-sm text-muted-foreground">
                      Icon library for UI elements and navigation
                    </p>
                    <div className="flex gap-2 mt-2">
                      <Badge variant="secondary">Icons</Badge>
                      <Badge variant="secondary">Open Source</Badge>
                    </div>
                  </div>
                  <a 
                    href="https://lucide.dev" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-primary hover:text-primary/80 transition-colors"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </CardContent>
            </Card>

            {/* Development Tools */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Code className="h-5 w-5" />
                  Development Tools & Libraries
                </CardTitle>
                <CardDescription>
                  Frameworks, libraries, and tools used in development
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-semibold mb-2">Next.js</h3>
                    <p className="text-sm text-muted-foreground mb-2">React framework for production</p>
                    <Badge variant="outline">Frontend Framework</Badge>
                  </div>
                  
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-semibold mb-2">Express.js</h3>
                    <p className="text-sm text-muted-foreground mb-2">Node.js web framework</p>
                    <Badge variant="outline">Backend Framework</Badge>
                  </div>
                  
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-semibold mb-2">Prisma</h3>
                    <p className="text-sm text-muted-foreground mb-2">Database ORM and toolkit</p>
                    <Badge variant="outline">Database</Badge>
                  </div>
                  
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-semibold mb-2">Tailwind CSS</h3>
                    <p className="text-sm text-muted-foreground mb-2">Utility-first CSS framework</p>
                    <Badge variant="outline">Styling</Badge>
                  </div>
                  
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-semibold mb-2">TypeScript</h3>
                    <p className="text-sm text-muted-foreground mb-2">Typed JavaScript at scale</p>
                    <Badge variant="outline">Language</Badge>
                  </div>
                  
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-semibold mb-2">Zod</h3>
                    <p className="text-sm text-muted-foreground mb-2">TypeScript-first schema validation</p>
                    <Badge variant="outline">Validation</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Authentication & Security */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5" />
                  Authentication & Security
                </CardTitle>
                <CardDescription>
                  Services that handle user authentication and security
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h3 className="font-semibold">Clerk</h3>
                    <p className="text-sm text-muted-foreground">
                      Complete authentication and user management solution
                    </p>
                    <div className="flex gap-2 mt-2">
                      <Badge variant="secondary">Authentication</Badge>
                      <Badge variant="secondary">User Management</Badge>
                    </div>
                  </div>
                  <a 
                    href="https://clerk.com" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-primary hover:text-primary/80 transition-colors"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </CardContent>
            </Card>

            {/* Data Sources */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-5 w-5" />
                  Data Sources & APIs
                </CardTitle>
                <CardDescription>
                  External services that provide data and functionality
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h3 className="font-semibold">Alpha Vantage</h3>
                    <p className="text-sm text-muted-foreground">
                      Real-time and historical stock data and financial news
                    </p>
                    <div className="flex gap-2 mt-2">
                      <Badge variant="secondary">Stock Data</Badge>
                      <Badge variant="secondary">Financial News</Badge>
                    </div>
                  </div>
                  <a 
                    href="https://www.alphavantage.co" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-primary hover:text-primary/80 transition-colors"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>

                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h3 className="font-semibold">Formspree</h3>
                    <p className="text-sm text-muted-foreground">
                      Form handling service for user feedback and reports
                    </p>
                    <div className="flex gap-2 mt-2">
                      <Badge variant="secondary">Form Handling</Badge>
                      <Badge variant="secondary">Feedback</Badge>
                    </div>
                  </div>
                  <a 
                    href="https://formspree.io" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-primary hover:text-primary/80 transition-colors"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </CardContent>
            </Card>

            {/* Open Source */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Globe className="h-5 w-5" />
                  Open Source Community
                </CardTitle>
                <CardDescription>
                  Open source projects and community contributions
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 border rounded-lg">
                  <h3 className="font-semibold mb-2">Special Thanks</h3>
                  <p className="text-sm text-muted-foreground">
                    We extend our gratitude to the open source community, contributors, and developers 
                    who have made the tools and libraries we use possible. Your work enables innovation 
                    and helps build better software for everyone.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Legal Notice */}
            <Card className="border-amber-200 bg-amber-50/50">
              <CardHeader>
                <CardTitle className="text-amber-800">Legal Notice</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-amber-700">
                  All third-party resources are used in accordance with their respective licenses and terms of service. 
                  This platform is for educational and demonstration purposes. Please ensure you have the appropriate 
                  rights and licenses for any content you use in your own projects.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}


