"use client";

import { useUser, useAuth, SignInButton, SignUpButton } from "@clerk/nextjs";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "react-hot-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const POLITICAL_AFFILIATIONS = [
  { value: "democrat", label: "Democrat" },
  { value: "republican", label: "Republican" },
  { value: "independent", label: "Independent" },
  { value: "libertarian", label: "Libertarian" },
  { value: "green", label: "Green Party" },
  { value: "other", label: "Other Party" },
  { value: "none", label: "No Political Affiliation" },
  { value: "prefer_not_to_say", label: "Prefer Not to Say" },
];

export default function ProfilePage() {
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    username: "",
    politicalAffiliation: "",
  });
  const [usernameError, setUsernameError] = useState("");

  const usernameRegex = /^[a-zA-Z0-9]+$/;

  const handleUsernameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (value === "" || usernameRegex.test(value)) {
      setFormData({ ...formData, username: value });
      setUsernameError("");
    } else {
      setUsernameError("Username can only contain letters and numbers, no spaces or special characters.");
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
    if (!formData.username || !usernameRegex.test(formData.username)) {
      setUsernameError("Username can only contain letters and numbers, no spaces or special characters.");
      return;
    }
    setIsLoading(true);
    try {
      const token = await getToken();
      const response = await fetch("http://localhost:3001/api/users/profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          clerkId: user.id,
          email: user.primaryEmailAddress?.emailAddress,
          username: formData.username,
          politicalAffiliation: formData.politicalAffiliation,
        }),
      });

      if (!response.ok) throw new Error("Failed to create profile");
      toast.success("Profile created successfully!");
      // Redirect to profile view page after success
      router.push("/profile/view");
    } catch (error) {
      console.error("Profile creation error:", error);
      toast.error("Failed to create profile");
    } finally {
      setIsLoading(false);
    }
  };

  if (!isLoaded) {
    return <div>Loading...</div>;
  }

  if (!user) {
    return (
      <div className="container max-w-2xl mx-auto py-8">
        <div className="bg-card rounded-lg shadow-lg p-6 text-center">
          <h1 className="text-2xl font-bold mb-4">Welcome to Politix</h1>
          <p className="text-muted-foreground mb-6">
            Create an account or sign in to get started.
          </p>
          <div className="space-y-4">
            <SignUpButton mode="modal">
              <Button size="lg" className="px-8 w-full bg-primary text-primary-foreground hover:bg-primary/90">
                Create Account
              </Button>
            </SignUpButton>
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">
                  Or
                </span>
              </div>
            </div>
            <SignInButton mode="modal">
              <Button size="lg" variant="outline" className="px-8 w-full text-foreground">
                Sign In
              </Button>
            </SignInButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-2xl mx-auto py-8">
      <div className="bg-card rounded-lg shadow-lg p-6">
        <h1 className="text-2xl font-bold mb-6">Create Your Profile</h1>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              value={formData.username}
              onChange={handleUsernameChange}
              placeholder="Choose a username"
              required
            />
            {usernameError && (
              <p className="text-red-500 text-sm mt-1">{usernameError}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="politicalAffiliation">Political Affiliation</Label>
            <Select
              value={formData.politicalAffiliation}
              onValueChange={(value) => 
                setFormData({ ...formData, politicalAffiliation: value })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select your political affiliation" />
              </SelectTrigger>
              <SelectContent>
                {POLITICAL_AFFILIATIONS.map((affiliation) => (
                  <SelectItem key={affiliation.value} value={affiliation.value}>
                    {affiliation.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button type="submit" disabled={isLoading} className="w-full text-foreground">
            {isLoading ? "Creating Profile..." : "Create Profile"}
          </Button>
        </form>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h2 className="font-semibold mb-2">Your Clerk Profile</h2>
          <p>Email: {user.primaryEmailAddress?.emailAddress}</p>
          <p>Name: {user.fullName}</p>
        </div>
      </div>
    </div>
  );
} 