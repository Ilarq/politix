"use client";

import { UserProfile } from "@clerk/nextjs";
import React from "react";

export default function AccountSettingsCatchAll() {
  return (
    <div className="flex justify-center py-8">
      <UserProfile routing="path" path="/account-settings" />
    </div>
  );
}
