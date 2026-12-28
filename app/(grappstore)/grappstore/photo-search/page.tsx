import { redirect } from "next/navigation";

// Photo search only showed fixed matches, so it is hidden until it is real (7-B43).
export default function PhotoSearchPage() {
  redirect("/grappstore");
}
