"use client";

import { UserProfile } from "@clerk/nextjs";
import React from "react";

export default function AccountSettingsPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Account Settings</h1>
          <p className="text-muted-foreground">Manage your profile and account preferences</p>
        </div>
        
        <div className="bg-card rounded-lg shadow-lg border">
          <style jsx>{`
            .cl-formButtonPrimary {
              font-size: 14px !important;
              font-weight: 500 !important;
            }
            .cl-formButtonSecondary {
              font-size: 14px !important;
              font-weight: 500 !important;
            }
          `}</style>
          <UserProfile 
            routing="path" 
            path="/account-settings"
            appearance={{
              elements: {
                // Main container
                rootBox: 'w-full',
                card: 'shadow-none border-0 bg-transparent',
                
                // Header styling
                headerTitle: 'text-xl font-semibold text-foreground',
                headerSubtitle: 'text-sm text-muted-foreground',
                
                // Navigation tabs
                navbar: 'border-b border-border bg-muted/30',
                navbarButton: 'text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 px-4 py-2 rounded-md transition-colors',
                navbarButtonActive: 'text-sm text-primary bg-primary/10 border-b-2 border-primary',
                
                // Form elements
                formButtonPrimary: 'bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-medium px-6 py-2 rounded-md transition-colors !text-sm !font-medium',
                formButtonSecondary: 'bg-secondary hover:bg-secondary/80 text-secondary-foreground text-sm font-medium px-6 py-2 rounded-md transition-colors !text-sm !font-medium',
                formFieldInput: 'border border-input bg-background text-foreground text-sm rounded-md px-3 py-2 focus:ring-2 focus:ring-ring focus:border-transparent',
                formFieldLabel: 'text-sm text-foreground font-medium mb-1',
                formFieldSuccessText: 'text-xs text-green-600',
                formFieldErrorText: 'text-xs text-destructive',
                
                // Profile image
                avatarBox: 'w-20 h-20',
                avatarImage: 'rounded-full',
                imageUploaderButton: 'bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-md text-sm font-medium',
                imageUploaderButtonSecondary: 'text-destructive hover:text-destructive/80 px-4 py-2 rounded-md text-sm font-medium',
                
                // Identity preview
                identityPreview: 'bg-muted/30 rounded-lg p-4 border border-border',
                identityPreviewText: 'text-sm text-foreground',
                identityPreviewEditButton: 'text-sm text-primary hover:text-primary/80 font-medium',
                
                // Security elements
                securityPage: 'space-y-6',
                securitySection: 'bg-muted/30 rounded-lg p-4 border border-border',
                securitySectionTitle: 'text-sm font-semibold text-foreground mb-2',
                securitySectionDescription: 'text-sm text-muted-foreground mb-4',
                
                // Connected accounts
                connectedAccount: 'bg-muted/30 rounded-lg p-4 border border-border',
                connectedAccountButton: 'bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-md text-sm font-medium',
                
                // Danger zone
                dangerSection: 'bg-destructive/10 border border-destructive/20 rounded-lg p-4',
                dangerSectionTitle: 'text-sm text-destructive font-semibold',
                dangerSectionDescription: 'text-sm text-destructive/80',
                dangerButton: 'bg-destructive hover:bg-destructive/90 text-destructive-foreground px-4 py-2 rounded-md text-sm font-medium',
                
                // Footer
                footer: 'border-t border-border pt-4 mt-6',
                footerActionLink: 'text-sm text-primary hover:text-primary/80 font-medium',
                
                // General styling
                dividerLine: 'border-border',
                dividerText: 'text-sm text-muted-foreground',
                formResendCodeLink: 'text-sm text-primary hover:text-primary/80 font-medium',
                otpCodeFieldInput: 'border border-input bg-background text-foreground text-sm rounded-md px-3 py-2 text-center font-mono focus:ring-2 focus:ring-ring focus:border-transparent',
              },
              variables: {
                colorPrimary: 'hsl(221.2 83.2% 53.3%)',
                colorBackground: 'hsl(0 0% 100%)',
                colorText: 'hsl(222.2 84% 4.9%)',
                colorTextSecondary: 'hsl(215.4 16.3% 46.9%)',
                colorDanger: 'hsl(0 84.2% 60.2%)',
                colorSuccess: 'hsl(142.1 76.2% 36.3%)',
                borderRadius: '0.5rem',
                fontFamily: 'inherit',
                fontSize: '14px',
                fontWeight: {
                  normal: '400',
                  medium: '500',
                  bold: '700',
                },
                spacingUnit: '1rem',
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}
