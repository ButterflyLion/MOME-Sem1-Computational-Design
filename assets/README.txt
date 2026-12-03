THE QUIET BETWEEN STARS — STORY ASSET PACK Version: 1.0 Format:
Plain-text narrative assets for a web-based comic / visual-novel game.

CONTENTS - story/prologue.txt Opening scene and time jump -
story/chapter_01.txt The Application - story/chapter_02.txt The Things
We Don’t Say - story/chapter_03.txt The Orbit - story/chapter_04.txt The
Cost of Coming Home - story/chapter_05.txt The Quiet Between Stars -
story/ending_a.txt The Things We Save - story/ending_b.txt The Weight of
Ambition - story/ending_c.txt A Different Kind of Courage -
reference/characters.txt Character descriptions and visual continuity -
reference/places.txt Location descriptions - reference/objects.txt
Important props and visual continuity - reference/game_flow.txt Choice
IDs, branch notes, and suggested state flags

TEXT CONVENTIONS [SECTION] identifies a story section. [SCENE]
identifies a location/time. [PANEL] is a comic-panel direction for the
illustrator or renderer. [NARRATOR] is caption text.
[DIALOGUE:CHARACTER_ID] is spoken dialogue. [INTERNAL:CHARACTER_ID] is
internal monologue. [CHOICE] begins a player decision. [OPTION] gives an
option ID, visible choice text, and route/state effect. [END] marks the
end of a scene or section.

CHARACTER IDS MARA, ELENA, THOMAS, MARGARET, JAMES

IMPLEMENTATION NOTES 1. Treat each story file as a self-contained
content asset. 2. Keep the bracketed labels as metadata; render only
their content. 3. Choice IDs are stable identifiers. Do not use the
visible choice text as a programmatic ID. 4. The story is designed to
converge between chapters. Early choices change relationship/state flags
and selected lines, while the final choice selects one of three endings.
5. Suggested state variables: - trust_elena: “open” or “guarded” -
risk_choice: “elena”, “mara”, or “delay” - mission_choice:
“save_life_support”, “attempt_repair”, or “evacuate” - final_choice:
“override”, “hold_course”, or “elena_decides” 6. The original script
uses fictional characters, a fictional programme, and fictional events.
Keep the visual design and dialogue original.
