import { FutureProgressApp } from "@/components/FutureProgressApp";
import { goalsDataset } from "@/lib/goals";

export default function Home() {
  return <FutureProgressApp dataset={goalsDataset} />;
}
