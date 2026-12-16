import { config } from "./config.js";
import { data, media, tags } from "../data/events.js";
import { createSite } from "./site/navigation.js";

createSite({ config, data, media, tags }).start();
