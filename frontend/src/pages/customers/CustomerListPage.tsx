import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getCustomers, CustomerFilters } from "@/api/customer.api";

// Assuming basic generic shadcn components are present or will be
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function CustomerListPage() {
  const [filters, setFilters] = useState<CustomerFilters>({
    page: 1,
    limit: 50,
    status: "ALL",
    search: "",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["customers", filters],
    queryFn: () => getCustomers(filters),
  });

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFilters((prev: CustomerFilters) => ({ ...prev, search: e.target.value, page: 1 }));
  };

  const handleStatusChange = (val: string) => {
    setFilters((prev: CustomerFilters) => ({ ...prev, status: val, page: 1 }));
  };

  const handlePageChange = (newPage: number) => {
    setFilters((prev: CustomerFilters) => ({ ...prev, page: newPage }));
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Customers</h1>
        <Button asChild>
          <Link to="/customers/new">Add Customer</Link>
        </Button>
      </div>

      <div className="flex gap-4">
        <Input
          placeholder="Search by ID or Name..."
          value={filters.search}
          onChange={handleSearch}
          className="max-w-sm"
        />
        <Select value={filters.status} onValueChange={handleStatusChange}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="INACTIVE">Inactive</SelectItem>
            <SelectItem value="DEFAULTER">Defaulter</SelectItem>
            <SelectItem value="CLOSED">Closed</SelectItem>
            <SelectItem value="BLACKLISTED">Blacklisted</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Full Name</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Route ID</TableHead>
              <TableHead>Opening Date</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center h-24">
                  Loading...
                </TableCell>
              </TableRow>
            ) : data?.customers?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center h-24">
                  No customers found.
                </TableCell>
              </TableRow>
            ) : (
              data?.customers?.map((customer: any) => (
                <TableRow key={customer.id}>
                  <TableCell className="font-medium">{customer.customer_id}</TableCell>
                  <TableCell>{customer.full_name}</TableCell>
                  <TableCell>{customer.status}</TableCell>
                  <TableCell>{customer.route_id || "N/A"}</TableCell>
                  <TableCell>
                    {new Date(customer.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" asChild>
                      <Link to={`/customers/${customer.id}`}>View</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {data?.metadata && (
        <div className="flex justify-between items-center">
          <span className="text-sm text-muted-foreground">
            Showing Page {data.metadata.page} of {data.metadata.totalPages} ({data.metadata.total} total)
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange((filters.page || 1) - 1)}
              disabled={data.metadata.page <= 1}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange((filters.page || 1) + 1)}
              disabled={data.metadata.page >= data.metadata.totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
