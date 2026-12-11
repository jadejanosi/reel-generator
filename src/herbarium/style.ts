// Color richness switch, set once per frame by the composition from props.palette.
// "rich" fills shapes with Sage, Dried Rose, Ochre and Linen; "quiet" keeps mostly line work.
export const STYLE = {rich: true};
export const fillAlpha = (quiet: number, rich: number) => (STYLE.rich ? rich : quiet);

// Neutral (no-topic) mode: the featured sign and planets step through the zodiac over the video.
// fade[name] dims a glyph while it hands over to the next one; signT is seconds since the sign changed.
export const TOPIC = {neutral: false, fade: {} as Record<string, number>, signT: 999};
