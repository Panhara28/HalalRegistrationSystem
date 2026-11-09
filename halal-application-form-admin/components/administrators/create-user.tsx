"use client";

// Cloned from the Business Registration nominee-shareholder admin's
// /en/secured/admin/internal-users/add ("Create User"): Full Name/
// Username/Email/Password/Phone/Role/Active-immediately form. "Full
// Name" is split into First/Last Name to match this domain's User
// model. Role is Admin/Reviewer (this schema's only two values); when
// Reviewer is picked, a Department select appears since that's what
// scopes a reviewer's Allocate/Assign visibility.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { roleLabel } from "@/lib/roles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function CreateUser() {
  const router = useRouter();
  const { toast } = useToast();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("admin");
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const [departmentId, setDepartmentId] = useState("");
  const [activeImmediately, setActiveImmediately] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<any[]>("/admin/departments")
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        setDepartments(
          list.map((d) => ({ id: String(d._id), name: d.name_en || d.name_kh || "Department" })),
        );
      })
      .catch(() => setDepartments([]));
  }, []);

  const isValid =
    firstName.trim() && lastName.trim() && username.trim() && email.trim() && password.length >= 6;

  const handleSubmit = async () => {
    if (!isValid) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch("/admin/administrators", {
        method: "POST",
        body: JSON.stringify({
          first_name_en: firstName.trim(),
          last_name_en: lastName.trim(),
          username: username.trim(),
          email: email.trim(),
          password,
          phone_number: phone.trim() || undefined,
          role,
          department: role === "reviewer" ? departmentId || undefined : undefined,
          is_active: activeImmediately,
        }),
      });
      const createdLabel = role === "admin" ? "Administrator" : roleLabel(role);
      toast({
        variant: "success",
        title: `${createdLabel} created`,
        description: `${firstName} ${lastName} can now sign in.`,
      });
      router.push("/administrators");
    } catch (err) {
      setError((err as Error)?.message || "Unable to create administrator.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Create User</h1>
        <p className="text-sm text-gray-500">Add a new admin or reviewer account.</p>
      </div>

      <div className="max-w-2xl rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>First Name</Label>
            <Input
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Enter first name"
            />
          </div>
          <div className="space-y-2">
            <Label>Last Name</Label>
            <Input
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Enter last name"
            />
          </div>
          <div className="space-y-2">
            <Label>Username</Label>
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Choose a username"
            />
          </div>
          <div className="space-y-2">
            <Label>Email Address</Label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email address"
            />
          </div>
          <div className="space-y-2">
            <Label>Password</Label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password"
            />
            <p className="text-xs text-gray-500">
              At least 8 characters, with an uppercase letter, a lowercase letter, a number and a
              symbol.
            </p>
          </div>
          <div className="space-y-2">
            <Label>Phone Number</Label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter phone number (optional)"
            />
          </div>
          <div className="space-y-2">
            <Label>Role</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="reviewer">Reviewer</SelectItem>
                <SelectItem value="halal_expert">Halal Expert</SelectItem>
                <SelectItem value="oknha_expert">President of HICIRAC</SelectItem>
                <SelectItem value="cabinet">Minister Of Commerce, Chairman of CHSC</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {role === "reviewer" && (
            <div className="space-y-2">
              <Label>Department</Label>
              <Select value={departmentId} onValueChange={setDepartmentId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select department (optional)" />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <label className="mt-4 flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={activeImmediately}
            onChange={(e) => setActiveImmediately(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
          />
          Active immediately
        </label>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

        <div className="mt-6 flex items-center gap-3">
          <Button onClick={handleSubmit} disabled={!isValid || submitting}>
            {submitting ? "Creating..." : "Create User"}
          </Button>
          <Button variant="outline" onClick={() => router.push("/administrators")}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
