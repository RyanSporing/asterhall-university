
extends Control

# ============================================================
# ASTERHALL UNIVERSITY - NONOGRAMS
# 6 difficulties, Normal and Color, 24 starter puzzles
#
# New:
# - Solved row / column clue fading
# - Automatic X marks for completed lines
# - Free erasing and correction
# - Magical picture reveal
# - Victory screen with Continue button
#
# Existing drag controls, layout and result signal retained.
# ============================================================

signal game_result_ready(result_data: Dictionary)

const DIFFICULTIES: Array[String] = [
	"Beginner", "Amateur", "Intermediate",
	"Advanced", "Expert", "Master"
]

const GRID_SIZES: Array[int] = [5, 8, 10, 12, 15, 18]
const PENALTIES: Array[int] = [3, 4, 5, 7, 9, 12]

const BACKGROUND: Color = Color("#151D35")
const PANEL_COLOR: Color = Color("#101A34")
const GOLD: Color = Color("#C5A04B")
const LIGHT_GOLD: Color = Color("#E5C775")
const IVORY: Color = Color("#E8DFC9")
const NAVY: Color = Color("#263D60")
const LAVENDER: Color = Color("#B6A8D4")

# States:
# 0 = empty
# 1 = normal fill
# 2 = X
# 3-9 = colored paint

const PAINT_COLORS: Dictionary = {
	3: Color("#D85A63"),
	4: Color("#4A82D9"),
	5: Color("#E7C348"),
	6: Color("#65B881"),
	7: Color("#A985DE"),
	8: Color("#ED9AC2"),
	9: Color("#E99B51")
}

const COLOR_NAMES: Dictionary = {
	3: "Red",
	4: "Blue",
	5: "Yellow",
	6: "Green",
	7: "Violet",
	8: "Pink",
	9: "Orange"
}

# ============================================================
# PUZZLE DATABASE
# Two puzzles per mode per difficulty.
# Each entry: [ID, name, encoded pixel art]
# ============================================================

const NORMAL_ART = [
	[
		["normal_star", "Arcane Star",
		"00100/01110/11111/01110/00100"],
		["normal_gem", "Tiny Gem",
		"01110/11111/11111/01110/00100"]
	],
	[
		["normal_pawn", "Chess Pawn",
		"00111000/00111000/00010000/00111000/00111000/01111100/01111100/11111110"],
		["normal_lantern", "Magic Lantern",
		"00011000/00111100/01111110/01100110/01100110/01111110/00111100/00011000"]
	],
	[
		["normal_book", "Spellbook",
		"0000000000/0111101110/1111111111/1100110011/1100110011/1100110011/1111111111/0111111110/0000110000/0000000000"],
		["normal_potion", "Potion Bottle",
		"0001111000/0001111000/0000110000/0001111000/0011111100/0111111110/0111111110/0011111100/0001111000/0000000000"]
	],
	[
		["normal_tower", "University Tower",
		"000011110000/000111111000/000111111000/001111111100/001100001100/001101101100/001100001100/001111111100/001101101100/001101101100/011111111110/011111111110"],
		["normal_knight", "Chess Knight",
		"000001110000/000111111000/001111111100/011110011100/011111111000/001111110000/000111100000/000111110000/001111111000/011111111100/111111111110/111111111110"]
	],
	[
		["normal_crest", "Asterhall Crest",
		"000000010000000/000001111100000/000111111111000/001111010111100/011110010011110/011100111001110/111001111100111/111111111111111/111001111100111/011100111001110/011110010011110/001111010111100/000111111111000/000001111100000/000000010000000"],
		["normal_flower", "Bramblepop's Bloom",
		"000001110000000/000111111100000/001111011110000/011110001111000/011100000111000/111001110011100/111011111011100/011011111011000/001001110010000/000000100000000/000001110000000/000011111000000/000111111100000/000001110000000/000000100000000"]
	],
	[
		["normal_warden", "Wyrn's Silhouette",
		"000001100110000000/000011111111000000/000111111111100000/001111111111110000/011110111101111000/011111111111111000/111111111111111100/111101111110111100/111111111111111100/011111111111111000/001111111111110000/000111111111100000/000011111111000000/000111111111100000/001111111111110000/011111111111111000/111111111111111100/111111111111111100"],
		["normal_beam", "Asterhall Beacon",
		"000000001000000000/000000011100000000/000000111110000000/000001111111000000/000011111111100000/000000011100000000/000000011100000000/000001111110000000/000011111111000000/000011000011000000/000011011011000000/000011000011000000/000011111111000000/000011011011000000/000011011011000000/000111111111100000/001111111111110000/011111111111111000"]
	]
]

const COLOR_ART = [
	[
		["color_gem", "Prismatic Gem",
		"00300/03340/33445/05545/00500"],
		["color_flower", "Enchanted Flower",
		"00300/33533/35553/06360/00600"]
	],
	[
		["color_lantern", "Golden Lantern",
		"00055000/00555500/05544550/05444550/05444550/05555550/00555500/00055000"],
		["color_pawn", "Royal Chess Pawn",
		"00044000/00444400/00444400/00055000/00555500/05555550/05555550/55555555"]
	],
	[
		["color_book", "Arcane Spellbook",
		"0000000000/0444405550/4444455555/4474455755/4474455755/4474455755/4444455555/0444455550/0000550000/0000000000"],
		["color_potion", "Rainbow Potion",
		"0005555000/0005555000/0000440000/0004444000/0044444400/0443333440/0433773340/0443333440/0044444400/0000000000"]
	],
	[
		["color_tower", "Moonlit Tower",
		"000055550000/000555555000/000544445000/005444444500/005440044500/005447744500/005440044500/005555555500/005447744500/005447744500/055555555550/055555555550"],
		["color_knight", "Royal Knight",
		"000004440000/000444444000/004444444400/044440034400/044444444000/004444440000/000555500000/000555550000/005555555000/055555555500/555555555550/555555555550"]
	],
	[
		["color_crest", "Asterhall Star Crest",
		"000000500000000/000005555500000/000555555555000/005554454555500/055540040045550/055407774004550/555047777400555/555777577777555/555047777400555/055407774004550/055540040045550/005554454555500/000555555555000/000005555500000/000000500000000"],
		["color_bloom", "Bramblepop's Garden",
		"000008880000000/000883338800000/008333833380000/083330003338000/083300000338000/833008880033800/833088888033800/083088888038000/008008880080000/000000600000000/000006660000000/000066666000000/000666666600000/000006660000000/000000600000000"]
	],
	[
		["color_warden", "Wyrn's Emblem",
		"000004400440000000/000044444444000000/000444444444400000/004444444444440000/044447444474444000/044444444444444000/444444444444444400/444474444447444400/444444444444444400/044444444444444000/004444444444440000/000444444444400000/000055555555000000/000555555555500000/005555555555550000/055555555555555000/555555555555555500/555555555555555500"],
		["color_beacon", "University Beacon",
		"000000005000000000/000000055500000000/000000555550000000/000005555555000000/000055555555500000/000000055500000000/000000044400000000/000004444440000000/000044444444000000/000044000044000000/000044077044000000/000044000044000000/000044444444000000/000044077044000000/000044077044000000/000555555555500000/005555555555550000/055555555555555000"]
	]
]
# ============================================================
# ADDITIONAL NORMAL NONOGRAMS
# Two new puzzles per difficulty
# ============================================================

const EXTRA_NORMAL_ART = [
	# BEGINNER - 5x5
	[
		[
			"normal_heart",
			"Heart of Asterhall",
			"01010/11111/11111/01110/00100"
		],
		[
			"normal_candle",
			"Little Magic Candle",
			"00100/00000/01110/01110/01110"
		]
	],

	# AMATEUR - 8x8
	[
		[
			"normal_mushroom",
			"Mooncap Mushroom",
			"00111100/01111110/11111111/11111111/01111110/00111100/00011000/00011000"
		],
		[
			"normal_key",
			"Enchanted Key",
			"01110000/10001000/10001000/10001000/01110101/00001110/00000111/00000011"
		]
	],

	# INTERMEDIATE - 10x10
	[
		[
			"normal_moon",
			"Moon and Stars",
			"0001110000/0011100000/0111000000/0111000000/0111100000/1111110010/0011111100/0001111000/0100000010/0000100000"
		],
		[
			"normal_owl",
			"Library Owl",
			"0100000010/0110000110/0111111110/0100110010/1100110011/1111111111/1111101111/0111111110/0111111110/0000010000"
		]
	],

	# ADVANCED - 12x12
	[
		[
			"normal_windmill",
			"Enchanted Windmill",
			"000010000000/001110110010/000111110110/000011111111/000001111000/011111111111/011111111111/111101111000/011001111000/010001111100/000011111110/000011111100"
		],
		[
			"normal_compass",
			"Compass Rose",
			"000000100000/000000100000/000001110000/000001010000/000011011000/001110001100/111000000011/001110001100/000011011000/000001010000/000001110000/000000100000"
		]
	],

	# EXPERT - 15x15
	[
		[
			"normal_archway",
			"Academy Archway",
			"000001111100000/000011111110000/000111111111000/000111111111000/001111101111100/001111000111100/001110000011100/001110000011100/001110000011100/001110000011100/001110000011100/001110000011100/001110000011100/001110000011100/001110000011100"
		],
		[
			"normal_oak",
			"Ancient Magical Oak",
			"000000111000000/000011111110000/000111111111000/001111111111100/011111111111110/111111111111111/111111111111111/111111111111111/011111111111110/001111111111100/000011111110000/000000111000000/000000111000000/011111111111110/011111111111110"
		]
	],

	# MASTER - 18x18
	[
		[
			"normal_noodlewild",
			"Noodlewild Silhouette",
			"010000000000000010/001110011110011100/001111111111111100/000111111111111000/000111111111111000/000111111111111000/000110011110011000/000110011110011000/001111111111111100/011111111111111110/011111111111111110/011111111111111110/011110111111011110/011111111111111110/001101111111101100/000001111111100000/000000111111000000/000000011110000000"
		],
		[
			"normal_grand_hall",
			"Grand University Hall",
			"000000000000000000/000000011110000000/000000111111000000/000001111111100000/000011111111110000/000011111111110000/000011111111110000/000011110011110000/000011110011110000/011111100001111110/011111100001111110/011111100001111110/010011100001110010/010011100001110010/010011100001110010/011111100001111110/011111100001111110/011111100001111110"
		]
	]
]
# ============================================================
# ADDITIONAL COLOR NONOGRAMS
# Two new puzzles per difficulty
# ============================================================

const EXTRA_COLOR_ART = [
	# BEGINNER - 5x5
	[
		[
			"color_heart",
			"Love Charm",
			"03030/33333/33333/08880/00800"
		],
		[
			"color_butterfly",
			"Magic Butterfly",
			"88588/88588/77577/77577/00500"
		]
	],

	# AMATEUR - 8x8
	[
		[
			"color_mushroom",
			"Mooncap Mushroom",
			"00777700/05577550/75577557/77777777/07799770/00799700/00099000/00099000"
		],
		[
			"color_candle",
			"Everglow Candle",
			"00099000/00059000/00099000/00777700/00777700/00777700/00777700/05555550"
		]
	],

	# INTERMEDIATE - 10x10
	[
		[
			"color_owl",
			"Moon Owl",
			"0700000070/0770000770/0777777770/0755775570/7755775577/7777777777/7777797777/0777777770/0774444770/0004444000"
		],
		[
			"color_chest",
			"Enchanted Treasure Chest",
			"0000000000/0555555550/0555555550/0555775550/0444774440/0999779990/0999779990/0999999990/0955995590/0055005500"
		]
	],

	# ADVANCED - 12x12
	[
		[
			"color_windmill",
			"Gilded Windmill",
			"000040000000/004440550040/000444550440/000044554444/000004444000/055555755555/055777775555/777709577000/077009577000/070009577700/000099997770/000099997900"
		],
		[
			"color_tree",
			"Living Magical Tree",
			"000066660000/000668666000/006666666600/066866668660/066666666660/066666666660/066666666660/006666666600/000066660000/000009900000/066666666660/066666666660"
		]
	],

	# EXPERT - 15x15
	[
		[
			"color_compass",
			"Star Compass",
			"000000070000000/000005575500000/000050757050000/000500757005000/005007757700500/050007555700050/050777545777050/775555444555577/050777545777050/050007555700050/005007757700500/000500757005000/000050757050000/000005575500000/000000070000000"
		],
		[
			"color_portal",
			"Arcane Portal",
			"000000555000000/000055777550000/000057444750000/000574484475000/000574383475000/005743888347500/005743888347500/005748888847500/005743888347500/005743888347500/000574383475000/000574484475000/000057444750000/000055777550000/000000555000000"
		]
	],

	# MASTER - 18x18
	[
		[
			"color_noodlewild",
			"Noodlewild Charm",
			"040000000000000040/004440088880044400/004448888888844400/000488888888884000/000488888888884000/000888888888888000/000885588885588000/000885588885588000/007788888888887700/077778888888877770/077778833338877770/077778844448877770/077770444444077770/077774444444477770/007704444444407700/000004444444400000/000000444444000000/000000044440000000"
		],
		[
			"color_grand_hall",
			"Asterhall Grand Hall",
			"000000000000000000/000000044440000000/000000444444000000/000004444444400000/000044444444440000/000044444444440000/000044444444440000/000044445544440000/000094445544490000/099999455554999990/099999944449999990/099999944449999990/095599944449995590/095599944449995590/095599944449995590/099999944449999990/099999944449999990/555555555555555555"
		]
	]
]

# ============================================================
# GAME STATE
# ============================================================

var _playing: bool = false
var _revealing: bool = false
var _elapsed: float = 0.0
var _mistakes: int = 0
var _match_id: String = ""

var _game_mode: int = 0
var _difficulty: int = 0
var _selected_tool: int = 1

var _size: int = 5
var _solution: Array[String] = []
var _puzzle_id: String = ""
var _puzzle_name: String = ""

var _states: Array = []
var _cell_buttons: Dictionary = {}
var _tool_buttons: Dictionary = {}
var _last_puzzles: Dictionary = {}
var _active_colors: Array[int] = []

var _row_clues: Array[Control] = []
var _column_clues: Array[Control] = []
var _row_done: Array[bool] = []
var _column_done: Array[bool] = []

# Stores coordinates of automatically placed X marks.
# Manual X marks are never included here.
var _auto_x: Dictionary = {}

var _clock: Label = null
var _gameplay_board: GridContainer = null

var _dragging: bool = false
var _drag_button: int = 0
var _drag_mark: int = 0
var _dragged_cells: Dictionary = {}
var _last_drag_position: Vector2 = Vector2.ZERO

var _panel_width: float = 900.0
var _panel_height: float = 600.0
var _cell_size: float = 50.0
var _row_clue_width: float = 65.0
var _column_clue_height: float = 65.0
var _clue_font_size: int = 15
var _palette_width: float = 0.0


# ============================================================
# READY AND TIMER
# ============================================================

func _ready() -> void:
	randomize()
	set_anchors_and_offsets_preset(
		Control.PRESET_FULL_RECT
	)
	_show_menu("Welcome to Asterhall Nonograms.")


func _process(delta: float) -> void:
	if not _playing:
		return

	_elapsed += delta
	_update_clock()

	if _dragging:
		var mask: int = (
			MOUSE_BUTTON_MASK_LEFT
			if _drag_button == MOUSE_BUTTON_LEFT
			else MOUSE_BUTTON_MASK_RIGHT
		)

		if (Input.get_mouse_button_mask() & mask) == 0:
			_dragging = false
			return

		_drag_over_path(
			get_viewport().get_mouse_position()
		)


# ============================================================
# BACKGROUND AND MAIN PANEL
# ============================================================

func _new_screen() -> VBoxContainer:
	for child in get_children():
		remove_child(child)
		child.queue_free()

	var screen_size: Vector2 = get_viewport_rect().size

	_panel_width = minf(
		screen_size.x * 0.96, 1300.0
	)
	_panel_height = minf(
		screen_size.y * 0.97, 900.0
	)

	_panel_width = maxf(
		100.0,
		minf(_panel_width, screen_size.x - 12.0)
	)
	_panel_height = maxf(
		100.0,
		minf(_panel_height, screen_size.y - 12.0)
	)

	var background: ColorRect = ColorRect.new()
	background.name = "AsterhallBackground"
	background.color = BACKGROUND
	background.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(background)
	background.set_anchors_and_offsets_preset(
		Control.PRESET_FULL_RECT
	)

	# Same approved midnight-blue/violet starfield.
	var shader: Shader = Shader.new()
	shader.code = """
shader_type canvas_item;

uniform vec4 top_color : source_color =
	vec4(0.035, 0.055, 0.14, 1.0);

uniform vec4 bottom_color : source_color =
	vec4(0.14, 0.085, 0.25, 1.0);

float random_value(vec2 p) {
	return fract(
		sin(dot(p, vec2(127.1, 311.7)))
		* 43758.5453
	);
}

void fragment() {
	vec2 uv = UV;

	vec4 color = mix(
		top_color,
		bottom_color,
		smoothstep(0.0, 1.0, uv.y)
	);

	float glow = 1.0 - distance(
		uv, vec2(0.5, 0.46)
	);

	color.rgb += vec3(0.055, 0.035, 0.11)
		* pow(max(glow, 0.0), 3.5);

	vec2 cells = uv * vec2(85.0, 48.0);
	float star = random_value(floor(cells));
	float visible = step(0.992, star);

	float dot_shape = 1.0 - smoothstep(
		0.02, 0.10,
		distance(fract(cells), vec2(0.5))
	);

	color.rgb += vec3(0.65, 0.55, 0.95)
		* visible * dot_shape * 0.45;

	COLOR = color;
}
"""
	var shader_material: ShaderMaterial = ShaderMaterial.new()
	shader_material.shader = shader
	background.material = shader_material

	var center: CenterContainer = CenterContainer.new()
	center.name = "ScreenCenter"
	add_child(center)
	center.set_anchors_and_offsets_preset(
		Control.PRESET_FULL_RECT
	)

	var panel: PanelContainer = PanelContainer.new()
	panel.name = "AsterhallPanel"
	panel.custom_minimum_size = Vector2(
		_panel_width, _panel_height
	)
	center.add_child(panel)

	var style: StyleBoxFlat = StyleBoxFlat.new()
	style.bg_color = PANEL_COLOR
	style.border_color = GOLD
	style.set_border_width_all(2)
	style.set_corner_radius_all(16)
	style.shadow_color = Color(0.0, 0.0, 0.0, 0.45)
	style.shadow_size = 14
	style.content_margin_left = 16
	style.content_margin_right = 16
	style.content_margin_top = 12
	style.content_margin_bottom = 12
	panel.add_theme_stylebox_override("panel", style)

	var stack: VBoxContainer = VBoxContainer.new()
	stack.name = "ContentStack"
	stack.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	stack.size_flags_vertical = Control.SIZE_EXPAND_FILL
	stack.add_theme_constant_override("separation", 6)
	panel.add_child(stack)

	return stack


# ============================================================
# UI HELPERS
# ============================================================

func _label(message: String, font_size: int = 18) -> Label:
	var result: Label = Label.new()
	result.text = message
	result.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	result.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	result.mouse_filter = Control.MOUSE_FILTER_IGNORE
	result.add_theme_color_override("font_color", IVORY)
	result.add_theme_font_size_override("font_size", font_size)
	return result


func _spacer() -> Control:
	var result: Control = Control.new()
	result.size_flags_vertical = Control.SIZE_EXPAND_FILL
	result.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return result


func _gold_button(
	message: String,
	width: float = 180.0,
	height: float = 44.0
) -> Button:
	var button: Button = Button.new()
	button.text = message
	button.custom_minimum_size = Vector2(width, height)
	button.focus_mode = Control.FOCUS_NONE
	button.add_theme_font_size_override("font_size", 16)

	var normal: StyleBoxFlat = StyleBoxFlat.new()
	normal.bg_color = GOLD
	normal.border_color = LIGHT_GOLD
	normal.set_border_width_all(2)
	normal.set_corner_radius_all(9)

	var hover: StyleBoxFlat = normal.duplicate() as StyleBoxFlat
	hover.bg_color = Color("#E0BD68")
	hover.border_color = Color("#FFE49A")

	var pressed: StyleBoxFlat = normal.duplicate() as StyleBoxFlat
	pressed.bg_color = Color("#A98235")

	button.add_theme_stylebox_override("normal", normal)
	button.add_theme_stylebox_override("hover", hover)
	button.add_theme_stylebox_override("pressed", pressed)

	for theme_name in [
		"font_color",
		"font_hover_color",
		"font_pressed_color"
	]:
		button.add_theme_color_override(name, PANEL_COLOR)

	return button


func _style_selector(selector: OptionButton) -> void:
	selector.focus_mode = Control.FOCUS_NONE
	selector.add_theme_font_size_override("font_size", 16)

	var style: StyleBoxFlat = StyleBoxFlat.new()
	style.bg_color = Color("#202D4C")
	style.border_color = GOLD
	style.set_border_width_all(1)
	style.set_corner_radius_all(8)
	style.content_margin_left = 12
	style.content_margin_right = 12
	style.content_margin_top = 8
	style.content_margin_bottom = 8

	selector.add_theme_stylebox_override("normal", style)
	selector.add_theme_stylebox_override("hover", style)
	selector.add_theme_color_override("font_color", IVORY)
	selector.add_theme_color_override("font_hover_color", IVORY)


# ============================================================
# MAIN SELECTION MENU
# ============================================================

func _show_menu(message: String) -> void:
	_playing = false
	_revealing = false
	_dragging = false
	_clock = null
	_gameplay_board = null

	_cell_buttons.clear()
	_tool_buttons.clear()
	_row_clues.clear()
	_column_clues.clear()

	var stack: VBoxContainer = _new_screen()
	stack.add_child(_spacer())

	var heading: Label = _label(
		"ASTERHALL UNIVERSITY", 25
	)
	heading.add_theme_color_override(
		"font_color", GOLD
	)
	stack.add_child(heading)
	stack.add_child(_label("NONOGRAMS", 24))
	stack.add_child(HSeparator.new())
	stack.add_child(_spacer())

	var center: CenterContainer = CenterContainer.new()
	center.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	stack.add_child(center)

	var column: VBoxContainer = VBoxContainer.new()
	column.custom_minimum_size.x = minf(
		360.0, _panel_width - 70.0
	)
	column.add_theme_constant_override("separation", 12)
	center.add_child(column)

	column.add_child(
		_label("Choose your game mode", 17)
	)

	var mode_selector: OptionButton = OptionButton.new()
	mode_selector.custom_minimum_size.y = 46
	mode_selector.add_item("Normal Nonograms", 0)
	mode_selector.add_item("Color Nonograms", 1)
	mode_selector.select(_game_mode)
	_style_selector(mode_selector)
	column.add_child(mode_selector)

	column.add_child(
		_label("Choose your difficulty", 17)
	)

	var difficulty_selector: OptionButton = OptionButton.new()
	difficulty_selector.custom_minimum_size.y = 46

	for i in range(DIFFICULTIES.size()):
		difficulty_selector.add_item(DIFFICULTIES[i], i)

	difficulty_selector.select(_difficulty)
	_style_selector(difficulty_selector)
	column.add_child(difficulty_selector)

	var play: Button = _gold_button(
		"Start Puzzle", 300.0, 54.0
	)
	play.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	column.add_child(play)

	play.pressed.connect(
		func() -> void:
			_game_mode = mode_selector.selected
			_difficulty = difficulty_selector.selected
			_start_puzzle()
	)

	stack.add_child(_spacer())
	var info: Label = _label(message, 15)
	info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	stack.add_child(info)
	stack.add_child(
		_label(
			"Complete magical pictures, one square at a time.",
			14
		)
	)
	stack.add_child(_spacer())


# ============================================================
# PUZZLE SELECTION AND LOADING
# ============================================================


func _choose_puzzle() -> Array:
	# Select the original puzzle collection.
	var catalog: Array = (
		NORMAL_ART if _game_mode == 0
		else COLOR_ART
	)

	# Select the new collection.
	var extra_catalog: Array = (
		EXTRA_NORMAL_ART if _game_mode == 0
		else EXTRA_COLOR_ART
	)

	# Combine the original and new puzzles
	# for the selected difficulty.
	var pool: Array = catalog[_difficulty].duplicate()
	pool.append_array(extra_catalog[_difficulty])

	var key: String = "%d_%d" % [
		_game_mode,
		_difficulty
	]

	var chosen_index: int = randi_range(
		0, pool.size() - 1
	)

	# Avoid repeating the previous picture.
	if pool.size() > 1 and _last_puzzles.has(key):
		var previous_id: String = str(
			_last_puzzles[key]
		)

		if str(pool[chosen_index][0]) == previous_id:
			chosen_index = (
				chosen_index + 1
			) % pool.size()

	var chosen: Array = pool[chosen_index]

	_last_puzzles[key] = str(chosen[0])

	return chosen

func _scale_art(
	art: String,
	target_size: int
) -> Array[String]:
	var source: PackedStringArray = art.split("/")
	var result: Array[String] = []

	if source.is_empty():
		return result

	var source_height: int = source.size()
	var source_width: int = source[0].length()

	for row in range(target_size):
		var source_y: int = mini(
			source_height - 1,
			int(floor(
				(float(row) + 0.5)
				* float(source_height)
				/ float(target_size)
			))
		)

		var line: String = ""

		for col in range(target_size):
			var source_x: int = mini(
				source_width - 1,
				int(floor(
					(float(col) + 0.5)
					* float(source_width)
					/ float(target_size)
				))
			)

			var character: String = "0"
			if source_x < source[source_y].length():
				character = source[source_y].substr(
					source_x, 1
				)
			line += character

		result.append(line)

	return result


func _solution_value(row: int, col: int) -> int:
	return int(_solution[row].substr(col, 1))


func _find_active_colors() -> void:
	_active_colors.clear()

	for row in range(_size):
		for col in range(_size):
			var value: int = _solution_value(row, col)
			if value >= 3 and not _active_colors.has(value):
				_active_colors.append(value)

	_active_colors.sort()


func _start_puzzle() -> void:
	_playing = true
	_revealing = false
	_elapsed = 0.0
	_mistakes = 0
	_dragging = false
	_dragged_cells.clear()

	_match_id = (
		str(Time.get_ticks_usec())
		+ "-" + str(randi())
	)

	_size = GRID_SIZES[_difficulty]
	var puzzle: Array = _choose_puzzle()

	_puzzle_id = str(puzzle[0])
	_puzzle_name = str(puzzle[1])
	_solution = _scale_art(str(puzzle[2]), _size)

	_find_active_colors()

	_selected_tool = 1
	if _game_mode == 1 and not _active_colors.is_empty():
		_selected_tool = _active_colors[0]

	_states.clear()
	_cell_buttons.clear()
	_tool_buttons.clear()
	_auto_x.clear()
	_row_clues.clear()
	_column_clues.clear()
	_row_done.clear()
	_column_done.clear()

	for row in range(_size):
		var line: Array[int] = []
		for col in range(_size):
			line.append(0)
		_states.append(line)

	for i in range(_size):
		_row_done.append(false)
		_column_done.append(false)

	_build_puzzle_screen()


# ============================================================
# CLUE GENERATION
# ============================================================

func _line_runs(index: int, is_row: bool) -> Array:
	var runs: Array = []
	var previous: int = 0
	var count: int = 0

	
	for cell_index in range(_size):
		var row: int = index if is_row else cell_index
		var col: int = cell_index if is_row else index
		var value: int = _solution_value(row, col)

		if _game_mode == 0 and value > 0:
			value = 1

		if value == 0:
			if count > 0:
				runs.append({
					"count": count, "color": previous
				})
			count = 0
			previous = 0
			continue

		if value == previous:
			count += 1
		else:
			if count > 0:
				runs.append({
					"count": count, "color": previous
				})
			count = 1
			previous = value

	if count > 0:
		runs.append({
			"count": count, "color": previous
		})

	return runs


func _calculate_board_size() -> void:
	var available_width: float = _panel_width - 48.0
	var available_height: float = _panel_height - 115.0

	_palette_width = 128.0 if _game_mode == 1 else 0.0
	available_width -= _palette_width

	var preferred_font: int = 22

	if _size <= 8:
		preferred_font = 22
	elif _size <= 12:
		preferred_font = 18
	elif _size <= 15:
		preferred_font = 15
	else:
		preferred_font = 13

	var clue_font: Font = get_theme_default_font()

	for font_size in range(preferred_font, 7, -1):
		_clue_font_size = font_size

		var maximum_row_width: float = 0.0
		var maximum_column_runs: int = 1
		var maximum_number_width: float = 0.0

		for row in range(_size):
			var runs: Array = _line_runs(row, true)
			var width_needed: float = 0.0

			for run in runs:
				var number_text: String = str(run["count"])

				var text_width: float = clue_font.get_string_size(
					number_text,
					HORIZONTAL_ALIGNMENT_LEFT,
					-1,
					_clue_font_size
				).x

				width_needed += ceilf(text_width)

			width_needed += float(maxi(0, runs.size() - 1)) * 4.0

			maximum_row_width = maxf(
				maximum_row_width,
				width_needed
			)

		for col in range(_size):
			var runs: Array = _line_runs(col, false)

			maximum_column_runs = maxi(
				maximum_column_runs,
				runs.size()
			)

			for run in runs:
				var text_width: float = clue_font.get_string_size(
					str(run["count"]),
					HORIZONTAL_ALIGNMENT_LEFT,
					-1,
					_clue_font_size
				).x

				maximum_number_width = maxf(
					maximum_number_width,
					ceilf(text_width)
				)

		var line_height: float = ceilf(
			clue_font.get_height(_clue_font_size)
		)

		_row_clue_width = maxf(
			35.0,
			maximum_row_width + 12.0
		)

		_column_clue_height = (
			float(maximum_column_runs) * line_height
			+ float(maximum_column_runs - 1) * 4.0
			+ 8.0
		)

		var grid_spacing: float = float(_size) * 2.0

		var width_for_cells: float = (
			available_width
			- _row_clue_width
			- grid_spacing
		)

		var height_for_cells: float = (
			available_height
			- _column_clue_height
			- grid_spacing
		)

		_cell_size = floorf(
			minf(
				65.0,
				minf(
					width_for_cells / float(_size),
					height_for_cells / float(_size)
				)
			)
		)

		if _cell_size >= maxf(
			line_height + 2.0,
			maximum_number_width + 4.0
		):
			break

	_cell_size = maxf(8.0, _cell_size)

func _clue_control(index: int, is_row: bool) -> Control:
	var holder: BoxContainer

	if is_row:
		holder = HBoxContainer.new()
		holder.custom_minimum_size = Vector2(
			_row_clue_width, _cell_size
		)
	else:
		holder = VBoxContainer.new()
		holder.custom_minimum_size = Vector2(
			_cell_size, _column_clue_height
		)

	holder.alignment = BoxContainer.ALIGNMENT_END
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	holder.add_theme_constant_override("separation", 4)

	var runs: Array = _line_runs(index, is_row)

	if runs.is_empty():
		var zero: Label = _label("0", _clue_font_size)
		zero.add_theme_color_override("font_color", GOLD)
		holder.add_child(zero)
		return holder

	for run in runs:
		var color_id: int = int(run["color"])
		var number: Label = _label(
			str(run["count"]), _clue_font_size
		)

		var clue_color: Color = LIGHT_GOLD

		if _game_mode == 1 and PAINT_COLORS.has(color_id):
			clue_color = PAINT_COLORS[color_id]

		number.add_theme_color_override(
			"font_color", clue_color
		)
		number.add_theme_color_override(
			"font_outline_color", Color("#080E20")
		)
		number.add_theme_constant_override(
			"outline_size", 1
		)
		holder.add_child(number)

	return holder


# ============================================================
# GAMEPLAY SCREEN
# Approved wide layout:
# Left header | Center clock | Right menu button
# Connected grid | Color tools at right
# ============================================================

func _build_puzzle_screen() -> void:
	var stack: VBoxContainer = _new_screen()
	_calculate_board_size()

	var header: HBoxContainer = HBoxContainer.new()
	header.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_theme_constant_override("separation", 8)
	stack.add_child(header)

	var left: VBoxContainer = VBoxContainer.new()
	left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	left.size_flags_stretch_ratio = 1.0
	left.add_theme_constant_override("separation", 4)
	header.add_child(left)

	var mode_name: String = (
		"NORMAL NONOGRAMS"
		if _game_mode == 0 else "COLOR NONOGRAMS"
	)

	var mode_label: Label = _label(mode_name, 16)
	mode_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	mode_label.add_theme_color_override(
		"font_color", GOLD
	)
	left.add_child(mode_label)

	var difficulty_label: Label = _label(
		"%s - %dx%d" % [
			DIFFICULTIES[_difficulty], _size, _size
		], 14
	)
	difficulty_label.horizontal_alignment = (
		HORIZONTAL_ALIGNMENT_LEFT
	)
	left.add_child(difficulty_label)

	var middle: CenterContainer = CenterContainer.new()
	middle.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	middle.size_flags_stretch_ratio = 1.0
	header.add_child(middle)

	_clock = _label("", 16)
	middle.add_child(_clock)
	_update_clock()

	var right: CenterContainer = CenterContainer.new()
	right.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	right.size_flags_stretch_ratio = 1.0
	header.add_child(right)

	var menu_button: Button = _gold_button(
		"Return to Menu", 155.0, 42.0
	)
	right.add_child(menu_button)
	menu_button.pressed.connect(
		func() -> void:
			_show_menu(
				"Puzzle abandoned. No result registered."
			)
	)

	stack.add_child(HSeparator.new())

	var play_area: HBoxContainer = HBoxContainer.new()
	play_area.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	play_area.size_flags_vertical = Control.SIZE_EXPAND_FILL
	play_area.add_theme_constant_override("separation", 12)
	stack.add_child(play_area)

	var board_center: CenterContainer = CenterContainer.new()
	board_center.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	board_center.size_flags_vertical = Control.SIZE_EXPAND_FILL
	play_area.add_child(board_center)

	var board: GridContainer = GridContainer.new()
	board.columns = _size + 1
	board.add_theme_constant_override("h_separation", 2)
	board.add_theme_constant_override("v_separation", 2)
	board_center.add_child(board)
	_gameplay_board = board

	var corner: Control = Control.new()
	corner.custom_minimum_size = Vector2(
		_row_clue_width, _column_clue_height
	)
	corner.mouse_filter = Control.MOUSE_FILTER_IGNORE
	board.add_child(corner)

	for col in range(_size):
		var column_clue: Control = _clue_control(
			col, false
		)
		board.add_child(column_clue)
		_column_clues.append(column_clue)

	for row in range(_size):
		var row_clue: Control = _clue_control(row, true)
		board.add_child(row_clue)
		_row_clues.append(row_clue)

		for col in range(_size):
			var cell: Button = Button.new()
			cell.custom_minimum_size = Vector2(
				_cell_size, _cell_size
			)
			cell.focus_mode = Control.FOCUS_NONE
			cell.mouse_filter = Control.MOUSE_FILTER_IGNORE
			board.add_child(cell)

			var key: String = "%d_%d" % [row, col]
			_cell_buttons[key] = cell
			_update_cell(row, col)

	if _game_mode == 1:
		_build_side_palette(play_area)


# ============================================================
# COLOR TOOLS
# ============================================================

func _build_side_palette(play_area: HBoxContainer) -> void:
	_tool_buttons.clear()

	var sidebar: VBoxContainer = VBoxContainer.new()
	sidebar.custom_minimum_size.x = 116.0
	sidebar.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sidebar.add_theme_constant_override("separation", 5)
	play_area.add_child(sidebar)

	sidebar.add_child(_spacer())

	var heading: Label = _label("PAINT TOOLS", 13)
	heading.add_theme_color_override("font_color", GOLD)
	sidebar.add_child(heading)
	sidebar.add_child(HSeparator.new())

	for color_id in _active_colors:
		_add_side_tool(
			sidebar,
			str(COLOR_NAMES[color_id]),
			color_id
		)

	_add_side_tool(sidebar, "X", 2)
	_add_side_tool(sidebar, "Erase", 0)
	sidebar.add_child(_spacer())

	_refresh_paint_tools()


func _add_side_tool(
	sidebar: VBoxContainer,
	tool_name: String,
	tool_id: int
) -> void:
	var button: Button = Button.new()
	button.text = tool_name
	button.custom_minimum_size = Vector2(108.0, 35.0)
	button.focus_mode = Control.FOCUS_NONE
	button.add_theme_font_size_override("font_size", 12)
	sidebar.add_child(button)
	_tool_buttons[tool_id] = button

	button.pressed.connect(
		func() -> void:
			_selected_tool = tool_id
			_refresh_paint_tools()
	)


func _refresh_paint_tools() -> void:
	for tool_id in _tool_buttons.keys():
		var button: Button = _tool_buttons[tool_id]
		var selected: bool = (
			int(tool_id) == _selected_tool
		)

		var style: StyleBoxFlat = StyleBoxFlat.new()

		if PAINT_COLORS.has(tool_id):
			style.bg_color = PAINT_COLORS[tool_id]
		elif int(tool_id) == 0:
			style.bg_color = IVORY
		else:
			style.bg_color = Color("#D5CBE5")

		style.border_color = (
			Color("#FFE49A") if selected else GOLD
		)
		style.set_border_width_all(3 if selected else 1)
		style.set_corner_radius_all(7)

		for theme_name in ["normal", "hover", "pressed"]:
			button.add_theme_stylebox_override(name, style)

		var font_color: Color = Color.WHITE
		if int(tool_id) in [0, 2, 5, 8, 9]:
			font_color = NAVY

		for theme_name in [
			"font_color", "font_hover_color",
			"font_pressed_color"
		]:
			button.add_theme_color_override(
				name, font_color
			)


# ============================================================
# CELL DISPLAY
# ============================================================

func _cell_key(row: int, col: int) -> String:
	return "%d_%d" % [row, col]



func _update_cell(row: int, col: int) -> void:
	var key: String = _cell_key(row, col)
	var cell: Button = _cell_buttons.get(key) as Button

	if cell == null:
		return

	var state: int = int(_states[row][col])
	var automatic: bool = _auto_x.has(key)

	# Filled cells have no symbols.
	# Only empty-cell X marks display text.
	cell.text = ""

	if state == 2:
		cell.text = "×" if automatic else "X"

	var style: StyleBoxFlat = StyleBoxFlat.new()

	if PAINT_COLORS.has(state):
		# Preserve Color Nonograms paint colors.
		style.bg_color = PAINT_COLORS[state]
	elif state == 1:
		# Midnight-blue filled squares.
		style.bg_color = Color("#354D76")
	elif state == 2:
		# Muted lavender-gray X squares.
		style.bg_color = (
			Color("#C3BED0") if automatic
			else Color("#BBB6CA")
		)
	else:
		# Softer unfilled squares.
		style.bg_color = Color("#C9C5D7")

	# Subtle borders instead of bright gold outlines.
	style.border_color = Color("#827C98")
	style.set_border_width_all(1)
	style.set_corner_radius_all(1)

	for theme_name in ["normal", "hover", "pressed"]:
		cell.add_theme_stylebox_override(theme_name, style)

	var font_color: Color = Color("#263550")

	if automatic:
		font_color = Color("#858096")

		for theme_name in [
			"font_color",
			"font_hover_color",
			"font_pressed_color"
		]:
			cell.add_theme_color_override(
				theme_name, font_color
			)

		cell.add_theme_font_size_override(
		"font_size",
		maxi(6, int(_cell_size * 0.40))
	)

	cell.clip_text = true

# ============================================================
# ROW / COLUMN COMPLETION
# ============================================================

func _line_is_correct(
	index: int,
	is_row: bool
) -> bool:
	
	for cell_index in range(_size):
		var row: int = index if is_row else cell_index
		var col: int = cell_index if is_row else index

		var expected: int = _solution_value(row, col)
		var state: int = int(_states[row][col])

		if expected == 0:
			# Blank or X is acceptable.
			if state != 0 and state != 2:
				return false
		elif _game_mode == 0:
			if state != 1:
				return false
		else:
			if state != expected:
				return false

	return true


func _add_automatic_x(
	index: int,
	is_row: bool
) -> void:
	for cell_index in range(_size):
		var row: int = index if is_row else cell_index
		var col: int = cell_index if is_row else index

		if _solution_value(row, col) != 0:
			continue

		if int(_states[row][col]) != 0:
			continue

		_states[row][col] = 2
		_auto_x[_cell_key(row, col)] = true
		_update_cell(row, col)


func _refresh_completed_lines() -> void:
	if not _playing:
		return

	var new_rows: Array[bool] = []
	var new_columns: Array[bool] = []

	for row in range(_size):
		new_rows.append(
			_line_is_correct(row, true)
		)

	for col in range(_size):
		new_columns.append(
			_line_is_correct(col, false)
		)

	# Remove automatic X marks from cells whose
	# row and column are both no longer complete.
	var keys_to_clear: Array = []

	for key in _auto_x.keys():
		var parts: PackedStringArray = (
			str(key).split("_")
		)
		if parts.size() != 2:
			continue

		var row: int = int(parts[0])
		var col: int = int(parts[1])

		if not new_rows[row] and not new_columns[col]:
			keys_to_clear.append(key)

	for key in keys_to_clear:
		var parts: PackedStringArray = (
			str(key).split("_")
		)
		var row: int = int(parts[0])
		var col: int = int(parts[1])

		_auto_x.erase(key)

		if int(_states[row][col]) == 2:
			_states[row][col] = 0
			_update_cell(row, col)

	# When a line becomes correct for the first
	# time, fill remaining blanks with subtle X's.
	for row in range(_size):
		if new_rows[row] and not _row_done[row]:
			_add_automatic_x(row, true)

	for col in range(_size):
		if new_columns[col] and not _column_done[col]:
			_add_automatic_x(col, false)

	# Fade clues for completed lines.
	for row in range(_size):
		_row_done[row] = new_rows[row]
		_row_clues[row].modulate.a = (
			0.35 if new_rows[row] else 1.0
		)

	for col in range(_size):
		_column_done[col] = new_columns[col]
		_column_clues[col].modulate.a = (
			0.35 if new_columns[col] else 1.0
		)


func _after_cell_change() -> void:
	_refresh_completed_lines()
	_update_clock()

	if _is_complete():
		_finish_puzzle()


# ============================================================
# MARK CELLS AND TIME PENALTIES
# ============================================================

func _mark_cell(
	row: int,
	col: int,
	mark: int
) -> void:
	if not _playing:
		return

	var previous: int = int(_states[row][col])

	if mark == 0 or mark == previous:
		return

	var key: String = _cell_key(row, col)
	_auto_x.erase(key)

	_states[row][col] = mark

	var expected: int = _solution_value(row, col)
	var incorrect: bool = false

	if _game_mode == 0:
		if mark == 1 and expected == 0:
			incorrect = true
		elif mark == 2 and expected != 0:
			incorrect = true
	else:
		if mark == 2:
			incorrect = expected != 0
		elif mark >= 3:
			incorrect = mark != expected

	if incorrect:
		_elapsed += float(PENALTIES[_difficulty])
		_mistakes += 1

	_update_cell(row, col)
	_after_cell_change()


func _update_clock() -> void:
	if _clock == null:
		return

	var seconds: int = int(floor(_elapsed))
	_clock.text = (
		"Time: %02d:%02d\nMistakes: %d"
		% [
			int(seconds / 60.0),
			seconds % 60,
			_mistakes
		]
	)


func _is_complete() -> bool:
	for row in range(_size):
		for col in range(_size):
			if not _cell_matches_solution(row, col):
				return false

	return true


func _cell_matches_solution(row: int, col: int) -> bool:
	var state: int = int(_states[row][col])
	var expected: int = _solution_value(row, col)

	if expected == 0:
		return state == 0 or state == 2
	if _game_mode == 0:
		return state == 1

	return state == expected


# ============================================================
# FINISH GAME
# Preserve the Asterhall XP result signal.
# Show the victory reveal instead of returning
# immediately to the selection menu.
# ============================================================

func _finish_puzzle() -> void:
	if not _playing:
		return

	_playing = false
	_dragging = false
	_revealing = true

	var duration: int = maxi(
		1, int(ceil(_elapsed))
	)

	var result_data: Dictionary = {
		"gameId": "nonograms",
		"difficulty": DIFFICULTIES[_difficulty],
		"mode": (
			"normal" if _game_mode == 0 else "color"
		),
		"puzzleId": _puzzle_id,
		"puzzleName": _puzzle_name,
		"duration": duration,
		"result": "completed",
		"source": "played-nonograms",
		"matchId": _match_id,
		"mistakes": _mistakes
	}

	# Only one result is emitted per completed game.
	game_result_ready.emit(result_data)
	
	# Send completed Nonograms results to the
	# Asterhall website when running in a browser.
	if OS.has_feature("web"):
		var website_result: Dictionary = result_data.duplicate()
		website_result["type"] = "asterhall-nonograms-result"

		var javascript: String = (
			"window.parent.postMessage("
			+ JSON.stringify(website_result)
			+ ", window.location.origin);"
		)

		JavaScriptBridge.eval(javascript, true)


	print(
		"ASTERHALL NONOGRAM RESULT: ",
		JSON.stringify(result_data)
	)

	# First fade the finished grid.
	if is_instance_valid(_gameplay_board):
		var fade: Tween = create_tween()
		fade.tween_property(
			_gameplay_board,
			"modulate:a",
			0.0,
			0.45
		)
		fade.tween_callback(_show_victory)
	else:
		_show_victory()


# ============================================================
# CREATE THE REVEALED PICTURE
#
# If a custom picture exists at:
# res://assets/nonograms/reveals/PUZZLE_ID.png
# it will be used.
#
# Otherwise the script creates colorized pixel art
# directly from the puzzle solution.
# ============================================================

func _reveal_color(
	row: int,
	col: int,
	value: int
) -> Color:
	if _game_mode == 1:
		return PAINT_COLORS.get(value, GOLD)

	# Give Normal silhouettes recognizable colors
	# in their completed illustration.
	var x: float = float(col) / float(maxi(1, _size - 1))
	var y: float = float(row) / float(maxi(1, _size - 1))

	if "flower" in _puzzle_id:
		if y > 0.60:
			return Color("#65B881")
		if y < 0.42:
			return Color("#ED9AC2")
		return Color("#E7C348")

	if "crest" in _puzzle_id or "star" in _puzzle_id:
		return (
			GOLD if (row + col) % 3 != 0
			else Color("#A985DE")
		)

	if "tower" in _puzzle_id or "beam" in _puzzle_id:
		if y < 0.30:
			return Color("#E7C348")
		return (
			Color("#D9CEB5") if x < 0.5
			else Color("#B4C3E3")
		)

	if "potion" in _puzzle_id:
		if y < 0.35:
			return Color("#B4C3E3")
		return Color("#A985DE")

	if "book" in _puzzle_id:
		return (
			Color("#E8DFC9") if x < 0.5
			else Color("#E5C775")
		)

	if "warden" in _puzzle_id:
		return (
			Color("#4A82D9") if y < 0.65
			else GOLD
		)

	if "gem" in _puzzle_id:
		return (
			Color("#A985DE") if x < 0.5
			else Color("#4A82D9")
		)

	return (
		Color("#B4C3E3") if y < 0.60
		else GOLD
	)


func _create_reveal_texture() -> Texture2D:
	var path: String = (
		"res://assets/nonograms/reveals/"
		+ _puzzle_id + ".png"
	)

	# Allows premium hand-painted art later.
	if ResourceLoader.exists(path):
		var custom_texture: Texture2D = (
			load(path) as Texture2D
		)
		if custom_texture != null:
			return custom_texture

	# Built-in illustrated pixel-art fallback.
	var image: Image = Image.create(
		_size, _size, false, Image.FORMAT_RGBA8
	)

	for row in range(_size):
		for col in range(_size):
			var value: int = _solution_value(row, col)

			if value == 0:
				image.set_pixel(
					col, row,
					Color(0.0, 0.0, 0.0, 0.0)
				)
			else:
				image.set_pixel(
					col, row,
					_reveal_color(row, col, value)
				)

	return ImageTexture.create_from_image(image)


# ============================================================
# VICTORY SCREEN
# ============================================================

func _show_victory() -> void:
	if not _revealing:
		return

	var stack: VBoxContainer = _new_screen()
	_clock = null
	_gameplay_board = null

	stack.add_child(_spacer())

	var heading: Label = _label(
		"PUZZLE COMPLETED!", 28
	)
	heading.add_theme_color_override(
		"font_color", GOLD
	)
	stack.add_child(heading)

	var subtitle: Label = _label(
		"An Asterhall creation has been revealed.", 16
	)
	stack.add_child(subtitle)

	stack.add_child(_spacer())

	# The finished picture.
	var art_center: CenterContainer = CenterContainer.new()
	art_center.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	stack.add_child(art_center)

	var art_frame: PanelContainer = PanelContainer.new()

	var frame_style: StyleBoxFlat = StyleBoxFlat.new()
	frame_style.bg_color = Color("#202C4B")
	frame_style.border_color = LIGHT_GOLD
	frame_style.set_border_width_all(3)
	frame_style.set_corner_radius_all(12)
	frame_style.content_margin_left = 12
	frame_style.content_margin_right = 12
	frame_style.content_margin_top = 12
	frame_style.content_margin_bottom = 12

	frame_style.shadow_color = Color(
		0.65, 0.45, 0.15, 0.30
	)
	frame_style.shadow_size = 18
	art_frame.add_theme_stylebox_override(
		"panel", frame_style
	)

	art_center.add_child(art_frame)

	var texture: TextureRect = TextureRect.new()
	texture.texture = _create_reveal_texture()
	texture.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	texture.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	texture.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED

	var picture_size: float = minf(
		360.0,
		_panel_height * 0.43
	)

	texture.custom_minimum_size = Vector2(
		picture_size, picture_size
	)
	art_frame.add_child(texture)

	# Smooth picture fade-in.
	texture.modulate.a = 0.0
	texture.scale = Vector2(0.94, 0.94)
	texture.pivot_offset = Vector2(
		picture_size * 0.5,
		picture_size * 0.5
	)

	var reveal_tween: Tween = create_tween()
	reveal_tween.set_parallel(true)
	reveal_tween.tween_property(
		texture, "modulate:a", 1.0, 0.75
	)
	reveal_tween.tween_property(
		texture, "scale",
		Vector2.ONE, 0.75
	).set_trans(Tween.TRANS_SINE)

	stack.add_child(_spacer())

	var name_label: Label = _label(
		_puzzle_name, 23
	)
	name_label.add_theme_color_override(
		"font_color", LIGHT_GOLD
	)
	stack.add_child(name_label)

	var result_text: String = (
		"%s | %s\nTime: %02d:%02d   |   Mistakes: %d"
		% [
			DIFFICULTIES[_difficulty],
			"Normal" if _game_mode == 0 else "Color",
			int(_elapsed / 60.0),
			int(_elapsed) % 60,
			_mistakes
		]
	)

	stack.add_child(_label(result_text, 16))

	# XP is awarded by the connected website/game
	# using game_result_ready.
	stack.add_child(
		_label("Your result has been recorded.", 14)
	)

	var continue_center: CenterContainer = (
		CenterContainer.new()
	)
	continue_center.size_flags_horizontal = (
		Control.SIZE_EXPAND_FILL
	)
	stack.add_child(continue_center)

	var continue_button: Button = _gold_button(
		"Continue to Results", 280.0, 52.0
	)
	continue_center.add_child(continue_button)

	continue_button.pressed.connect(
		func() -> void:
			if OS.has_feature("web"):
				JavaScriptBridge.eval(
					"if (window.parent !== window) {" +
					"window.parent.postMessage(" +
					"{type: 'asterhall-nonograms-show-results'}," +
					"window.location.origin);" +
					"}",
					true
				)
			else:
				_show_menu(
					"Choose another puzzle to continue."
				)
	)

	stack.add_child(_spacer())


# ============================================================
# MOUSE INPUT
# ============================================================

func _input(event: InputEvent) -> void:
	if not _playing:
		return

	if event is InputEventMouseButton:
		var mouse: InputEventMouseButton = event

		if mouse.button_index != MOUSE_BUTTON_LEFT \
		and mouse.button_index != MOUSE_BUTTON_RIGHT:
			return

		if mouse.pressed:
			var cell_position: Vector2i = (
				_cell_at_pointer(mouse.position)
			)
			if cell_position.x < 0:
				return

			_drag_button = int(mouse.button_index)

			var requested_mark: int = 1

			if mouse.button_index == MOUSE_BUTTON_RIGHT:
				requested_mark = 2
			elif _game_mode == 1:
				requested_mark = _selected_tool

			var current: int = int(
				_states[cell_position.x][cell_position.y]
			)

			if _game_mode == 0:
				_drag_mark = (
					0 if current == requested_mark
					else requested_mark
				)
			else:
				_drag_mark = requested_mark

			_dragging = true
			_dragged_cells.clear()
			_last_drag_position = mouse.position
			_apply_drag_cell(cell_position)

			get_viewport().set_input_as_handled()

		elif _dragging \
		and int(mouse.button_index) == _drag_button:
			_drag_over_path(mouse.position)
			_dragging = false
			get_viewport().set_input_as_handled()

	elif event is InputEventMouseMotion and _dragging:
		var motion: InputEventMouseMotion = event

		var mask: int = (
			MOUSE_BUTTON_MASK_LEFT
			if _drag_button == MOUSE_BUTTON_LEFT
			else MOUSE_BUTTON_MASK_RIGHT
		)

		if (motion.button_mask & mask) == 0:
			_dragging = false
			return

		_drag_over_path(motion.position)


func _cell_at_pointer(
	pointer_position: Vector2
) -> Vector2i:
	for row in range(_size):
		for col in range(_size):
			var cell: Button = (
				_cell_buttons.get(
					_cell_key(row, col)
				) as Button
			)

			if cell == null:
				continue

			if cell.get_global_rect().has_point(
				pointer_position
			):
				return Vector2i(row, col)

	return Vector2i(-1, -1)


# ============================================================
# DRAG-TO-PAINT
# ============================================================

func _drag_over_path(new_position: Vector2) -> void:
	if not _playing:
		return

	var distance: float = (
		_last_drag_position.distance_to(new_position)
	)
	var steps: int = maxi(
		1, int(ceil(distance / 8.0))
	)

	for i in range(1, steps + 1):
		var fraction: float = float(i) / float(steps)

		var point: Vector2 = (
			_last_drag_position.lerp(
				new_position, fraction
			)
		)

		var cell_position: Vector2i = _cell_at_pointer(point)

		if cell_position.x >= 0:
			_apply_drag_cell(cell_position)

		if not _playing:
			break

	_last_drag_position = new_position



func _apply_drag_cell(cell_position: Vector2i) -> void:
	if not _playing:
		return

	var row: int = cell_position.x
	var col: int = cell_position.y
	var key: String = _cell_key(row, col)

	if _dragged_cells.has(key):
		return

	_dragged_cells[key] = true

	var current: int = int(_states[row][col])

	# Erasing is free and applies no penalty.
	if _drag_mark == 0:
		if current != 0:
			_auto_x.erase(key)
			_states[row][col] = 0
			_update_cell(row, col)
			_after_cell_change()
		return

	# Protect existing colors.
	if _game_mode == 1:
		if _drag_mark >= 3 and current >= 3:
			if current != _drag_mark:
				return

		if _drag_mark == 2 and current >= 3:
			return

	if current == _drag_mark:
		return

	_mark_cell(row, col, _drag_mark)
