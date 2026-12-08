import { permanentRedirect } from "next/navigation";

/* "Mon DevFest" is an event wrap now: it opens from an organiser's link, listed in « À l'affiche ». */
export default function DevfestWrapPage() {
  permanentRedirect("/evenements");
}
