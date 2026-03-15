import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, Link } from "react-router-dom";
import { getCustomerById, updateCustomerStatus, approveCustomer } from "@/api/customer.api";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Assuming you have an auth store like this already in your architecture
import { useAuthStore } from "@/store/authStore"; 

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const isAdmin = user?.role === "ADMIN";

  const [selectedStatus, setSelectedStatus] = useState<string>("");

  const { data: customer, isLoading } = useQuery({
    queryKey: ["customer", id],
    queryFn: () => getCustomerById(id as string),
    enabled: !!id,
  });

  const statusMutation = useMutation({
    mutationFn: (status: string) => updateCustomerStatus(id as string, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer", id] });
    },
  });

  const approveMutation = useMutation({
    mutationFn: () => approveCustomer(id as string),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer", id] });
    },
  });

  const handleUpdateStatus = () => {
    if (selectedStatus) statusMutation.mutate(selectedStatus);
  };

  if (isLoading) return <div className="p-6">Loading...</div>;
  if (!customer) return <div className="p-6">Customer not found</div>;

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">
          Customer Detail: {customer.customer_id}
        </h1>
        {isAdmin && (
          <Button variant="outline" asChild>
            <Link to={`/customers/${id}/edit`}>Edit</Link>
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Basic Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div><span className="font-medium">Name:</span> {customer.full_name}</div>
            <div><span className="font-medium">Status:</span> {customer.status}</div>
            <div><span className="font-medium">Occupation:</span> {customer.occupation || "N/A"}</div>
            <div><span className="font-medium">Phone:</span> {customer.phone_numbers?.join(", ")}</div>
            <div><span className="font-medium">Created At:</span> {new Date(customer.created_at).toLocaleString()}</div>
            <div><span className="font-medium">Approval:</span> {customer.approved_by ? `Approved by ${customer.approved_by}` : "Pending Approval"}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Documents & Loans</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <h3 className="font-medium mb-1">Documents ({customer.documents?.length || 0})</h3>
              <ul className="list-disc list-inside text-muted-foreground">
                {customer.documents?.map((doc: any) => (
                  <li key={doc.id}>{doc.doc_type} - {doc.cloudinary_url}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-medium mb-1">Loan Accounts ({customer.loan_accounts?.length || 0})</h3>
              <ul className="list-disc list-inside text-muted-foreground">
                {customer.loan_accounts?.map((loan: any) => (
                  <li key={loan.id}>{loan.loan_account_number} ({loan.status})</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>Admin Actions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {!customer.approved_by && (
              <div>
                <Button 
                  onClick={() => approveMutation.mutate()} 
                  disabled={approveMutation.isPending}
                >
                  {approveMutation.isPending ? "Approving..." : "Approve Customer"}
                </Button>
              </div>
            )}
            
            <div className="flex gap-4 items-center border-t pt-4">
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Select new status..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                  <SelectItem value="DEFAULTER">Defaulter</SelectItem>
                  <SelectItem value="CLOSED">Closed</SelectItem>
                  <SelectItem value="BLACKLISTED">Blacklisted</SelectItem>
                </SelectContent>
              </Select>
              <Button 
                onClick={handleUpdateStatus} 
                disabled={!selectedStatus || statusMutation.isPending}
                variant="destructive"
              >
                {statusMutation.isPending ? "Updating..." : "Update Status"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
