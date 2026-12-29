// Scroll-driven blocks a guide places with a line of its own, `[[story:<name>]]` (GuideBody). The figures here are counts we made on the
// day the guide names, the same for every region; a live price belongs in the Markdown (`{{price:slug}}`), never here.
import { storyBars, storyFigures, storyTimeline } from "./story";

export const STORIES: Record<string, string> = {
  "tech-2027-totals": storyFigures([
    { show: "3,939", label: "products followed in three countries" },
    { show: "2 in 3", label: "still at or under their Black Friday price on 28 December" },
    { show: "17%", label: "off the typical processor in the US since early November" },
  ]),
  "tech-2027-still-low": storyBars("Share of US products still at or under their Black Friday price on 28 December 2026", [
    { label: `<a href="/us/cpus">Processors</a>`, value: 100, show: "100%", note: "26 products" },
    { label: `<a href="/us/desktops">Desktops</a>`, value: 87, show: "87%", note: "71" },
    { label: `<a href="/us/cameras">Cameras</a>`, value: 81, show: "81%", note: "360" },
    { label: `<a href="/us/soundbars">Soundbars</a>`, value: 78, show: "78%", note: "121" },
    { label: `<a href="/us/tvs">TVs</a>`, value: 70, show: "70%", note: "199" },
    { label: `<a href="/us/headphones">Headphones</a>`, value: 54, show: "54%", note: "379" },
    { label: `<a href="/us/laptops">Laptops</a>`, value: 52, show: "52%", note: "173" },
    { label: `<a href="/us/coffee-machines">Coffee machines</a>`, value: 47, show: "47%", note: "161" },
    { label: `<a href="/us/robot-vacuums">Robot vacuums</a>`, value: 43, show: "43%", note: "47" },
  ], 100),
  "tech-2027-calendar": storyTimeline([
    { when: "6 to 9 January", title: "CES in Las Vegas", text: "New TVs and laptops are announced here. Most reach stores months later, so today’s models aren’t old yet." },
    { when: "Spring", title: "New TV ranges arrive", text: "The outgoing sets start to come down." },
    { when: "From April", title: "Cheaper storage, if TrendForce is right", text: "It expects flash memory to keep falling from the second quarter." },
    { when: "July", title: "Prime Day and its rivals", text: "The usual mid-year sales. The 2027 dates aren’t out yet.", soon: true },
    { when: "26 November", title: "Black Friday", text: "The next chance for the products that have already bounced back.", soon: true },
  ]),
};
