# Performance
One animation loop updates a fixed 960×600 logical canvas. Delta time is capped to avoid large simulation jumps after tab switching. Expired particles are removed.