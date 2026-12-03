extends CanvasLayer

const GOLD := Color("#D9BC80")
const LIGHT_GOLD := Color("#F0DDB4")
const NAVY := Color("#101C30")
const TEXT_COLOR := Color("#E9E5DC")

const GUIDE_DELAY := 15.0

var controls_panel: PanelContainer
var toggle_hint: Label
var collapsed_hint: Label

var can_hide_controls: bool = false
var h_was_pressed: bool = false
var start_time: int = 0


func _ready() -> void:
	layer = 5
	process_mode = Node.PROCESS_MODE_ALWAYS

	_build_controls_panel()

	start_time = Time.get_ticks_msec()
	set_process(true)

	print("CAMPUS CONTROLS LOADED")


func _process(_delta: float) -> void:
	var h_pressed := Input.is_physical_key_pressed(KEY_H)

	if not can_hide_controls:
		var elapsed := (Time.get_ticks_msec() - start_time) / 1000.0
		var remaining := maxf(GUIDE_DELAY - elapsed, 0.0)

		if remaining > 0.0:
			toggle_hint.text = "Hide controls available in %ds" % ceili(remaining)
		else:
			can_hide_controls = true
			toggle_hint.text = "Press H to hide controls"

			print("CAMPUS CONTROLS UNLOCKED")

	if can_hide_controls:
		if h_pressed and not h_was_pressed:
			controls_panel.visible = not controls_panel.visible
			collapsed_hint.visible = not controls_panel.visible

			print("CAMPUS CONTROLS TOGGLED")

	h_was_pressed = h_pressed


func _build_controls_panel() -> void:
	var root := Control.new()
	add_child(root)

	root.set_anchors_and_offsets_preset(
		Control.PRESET_FULL_RECT
	)

	root.mouse_filter = Control.MOUSE_FILTER_IGNORE

	# Main controls panel
	controls_panel = PanelContainer.new()
	root.add_child(controls_panel)

	controls_panel.set_anchors_and_offsets_preset(
		Control.PRESET_BOTTOM_LEFT
	)

	controls_panel.offset_left = 20
	controls_panel.offset_right = 330
	controls_panel.offset_top = -20
	controls_panel.offset_bottom = -20

	controls_panel.grow_vertical = Control.GROW_DIRECTION_BEGIN
	controls_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE

	# Panel styling
	var panel_style := StyleBoxFlat.new()

	panel_style.bg_color = Color("#101C30EB")
	panel_style.border_color = GOLD
	panel_style.set_border_width_all(1)
	panel_style.set_corner_radius_all(12)

	panel_style.content_margin_left = 14
	panel_style.content_margin_right = 14
	panel_style.content_margin_top = 12
	panel_style.content_margin_bottom = 12

	panel_style.shadow_color = Color(0, 0, 0, 0.35)
	panel_style.shadow_size = 6

	controls_panel.add_theme_stylebox_override(
		"panel",
		panel_style
	)

	# Vertical layout
	var content := VBoxContainer.new()
	controls_panel.add_child(content)

	content.mouse_filter = Control.MOUSE_FILTER_IGNORE
	content.add_theme_constant_override("separation", 7)

	# Title
	var heading := Label.new()

	heading.text = "CAMPUS CONTROLS"
	heading.add_theme_font_size_override("font_size", 16)
	heading.add_theme_color_override("font_color", GOLD)
	heading.mouse_filter = Control.MOUSE_FILTER_IGNORE

	content.add_child(heading)

	# Divider
	var divider := ColorRect.new()

	divider.color = Color("#D9BC8066")
	divider.custom_minimum_size = Vector2(0, 1)
	divider.mouse_filter = Control.MOUSE_FILTER_IGNORE

	content.add_child(divider)

	# Instructions
	_add_control_row(content, "W A S D", "Move around")
	_add_control_row(content, "MOUSE", "Look around")
	_add_control_row(content, "ESC", "Release cursor")
	_add_control_row(content, "E", "Enter nearby building")

	# Bottom divider
	var bottom_divider := ColorRect.new()

	bottom_divider.color = Color("#D9BC8066")
	bottom_divider.custom_minimum_size = Vector2(0, 1)
	bottom_divider.mouse_filter = Control.MOUSE_FILTER_IGNORE

	content.add_child(bottom_divider)

	# Countdown and hide instruction
	toggle_hint = Label.new()

	toggle_hint.text = "Hide controls available in 15s"
	toggle_hint.add_theme_font_size_override("font_size", 12)
	toggle_hint.add_theme_color_override("font_color", GOLD)
	toggle_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toggle_hint.mouse_filter = Control.MOUSE_FILTER_IGNORE

	content.add_child(toggle_hint)

	# Collapsed controls reminder
	collapsed_hint = Label.new()
	root.add_child(collapsed_hint)

	collapsed_hint.text = "[H] Show controls"
	collapsed_hint.add_theme_font_size_override("font_size", 15)
	collapsed_hint.add_theme_color_override("font_color", LIGHT_GOLD)

	collapsed_hint.add_theme_color_override(
		"font_shadow_color",
		Color.BLACK
	)

	collapsed_hint.add_theme_constant_override("shadow_offset_x", 2)
	collapsed_hint.add_theme_constant_override("shadow_offset_y", 2)

	collapsed_hint.set_anchors_and_offsets_preset(
		Control.PRESET_BOTTOM_LEFT
	)

	collapsed_hint.offset_left = 20
	collapsed_hint.offset_top = -45
	collapsed_hint.offset_right = 240
	collapsed_hint.offset_bottom = -20

	collapsed_hint.mouse_filter = Control.MOUSE_FILTER_IGNORE
	collapsed_hint.hide()


func _add_control_row(
	parent: VBoxContainer,
	key_text: String,
	description: String
) -> void:

	var row := HBoxContainer.new()
	parent.add_child(row)

	row.add_theme_constant_override("separation", 12)
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE

	# Keyboard key background
	var key_panel := PanelContainer.new()
	row.add_child(key_panel)

	key_panel.custom_minimum_size = Vector2(88, 24)
	key_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE

	var key_style := StyleBoxFlat.new()

	key_style.bg_color = Color("#25354D")
	key_style.border_color = Color("#A99060")

	key_style.set_border_width_all(1)
	key_style.set_corner_radius_all(5)

	key_style.content_margin_left = 6
	key_style.content_margin_right = 6

	key_panel.add_theme_stylebox_override(
		"panel",
		key_style
	)

	# Keyboard key text
	var key_label := Label.new()

	key_label.text = key_text
	key_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	key_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER

	key_label.add_theme_font_size_override("font_size", 13)
	key_label.add_theme_color_override("font_color", LIGHT_GOLD)
	key_label.mouse_filter = Control.MOUSE_FILTER_IGNORE

	key_panel.add_child(key_label)

	# Description
	var description_label := Label.new()

	description_label.text = description
	description_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER

	description_label.add_theme_font_size_override("font_size", 14)
	description_label.add_theme_color_override("font_color", TEXT_COLOR)
	description_label.mouse_filter = Control.MOUSE_FILTER_IGNORE

	row.add_child(description_label)
