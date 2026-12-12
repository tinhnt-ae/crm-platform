import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { AppShell } from "@/components/templates/app-shell";

export default function Home() {
  return (
    <AppShell title="CRM Platform">
      <Card>
        <CardHeader>
          <CardTitle>Welcome</CardTitle>
        </CardHeader>
        <CardContent>
          The frontend scaffold is running. Feature screens are added after
          authentication.
        </CardContent>
      </Card>
    </AppShell>
  );
}
