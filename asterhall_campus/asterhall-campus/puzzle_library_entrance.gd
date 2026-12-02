extends Area3D

signal library_requested

var nearby_player: CharacterBody3D = null
var menu_open: bool = false
var interaction_hint: Label
var confirmation: ColorRect


func _ready() -> void:
	body_entered.connect(_on_body_entered)
	body_exited.connect(_on_body_exited)

	_create_interface()


func _create_interface() -> void:
	print("ASTERHALL: NEW LIBRARY INTERFACE LOADED")
	print("Library script: ", get_script().resource_path)
	var ui := CanvasLayer.new()
	ui.layer = 10
	add_child(ui)

	# Interaction message.
	interaction_hint = Label.new()
	interaction_hint.text = "Press E to enter Puzzle Library"
	interaction_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	interaction_hint.add_theme_font_size_override("font_size", 24)
	interaction_hint.add_theme_color_override(
		"font_color", Color("#E8CC83")
	)
	interaction_hint.add_theme_color_override(
		"font_outline_color", Color("#101A34")
	)
	interaction_hint.add_theme_constant_override(
		"outline_size", 6
	)

	ui.add_child(interaction_hint)

	interaction_hint.set_anchors_and_offsets_preset(
		Control.PRESET_CENTER_BOTTOM
	)

	interaction_hint.offset_left = -300
	interaction_hint.offset_right = 300
	interaction_hint.offset_top = -110
	interaction_hint.offset_bottom = -60
	interaction_hint.hide()

	# Darkened background.
	confirmation = ColorRect.new()
	confirmation.color = Color(0.03, 0.05, 0.12, 0.65)
	ui.add_child(confirmation)

	confirmation.set_anchors_and_offsets_preset(
		Control.PRESET_FULL_RECT
	)

	# Center the magical menu.
	var center := CenterContainer.new()
	confirmation.add_child(center)

	center.set_anchors_and_offsets_preset(
		Control.PRESET_FULL_RECT
	)

	# Main midnight-blue panel.
	var panel := PanelContainer.new()
	panel.custom_minimum_size = Vector2(520, 340)
	center.add_child(panel)

	var panel_style := StyleBoxFlat.new()
	panel_style.bg_color = Color("#101A34")
	panel_style.border_color = Color("#C5A04B")
	panel_style.set_border_width_all(2)
	panel_style.set_corner_radius_all(16)
	panel_style.shadow_color = Color(0, 0, 0, 0.5)
	panel_style.shadow_size = 18

	panel_style.content_margin_left = 32
	panel_style.content_margin_right = 32
	panel_style.content_margin_top = 24
	panel_style.content_margin_bottom = 28

	panel.add_theme_stylebox_override(
		"panel", panel_style
	)

	var content := VBoxContainer.new()
	content.add_theme_constant_override("separation", 16)
	content.alignment = BoxContainer.ALIGNMENT_CENTER
	panel.add_child(content)
	
	
	# University name.
	var university := Label.new()
	university.text = "A S T E R H A L L   U N I V E R S I T Y"
	university.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	university.add_theme_font_size_override("font_size", 12)
	university.add_theme_color_override(
		"font_color", Color("#C5A04B")
	)
	content.add_child(university)

	# Library title.
	var heading := Label.new()
	heading.text = "Puzzle Library"
	heading.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	heading.add_theme_font_size_override("font_size", 36)
	heading.add_theme_color_override(
		"font_color", Color("#E8CC83")
	)
	content.add_child(heading)

	# Magical subtitle.
	var subtitle := Label.new()
	subtitle.text = "Knowledge awaits beyond these doors."
	subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	subtitle.add_theme_font_size_override("font_size", 16)
	subtitle.add_theme_color_override(
		"font_color", Color("#D3C9B5")
	)
	content.add_child(subtitle)

	var separator := HSeparator.new()
	content.add_child(separator)

	# Confirmation question.
	var question := Label.new()
	question.text = "Would you like to enter the Puzzle Library?"
	question.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	question.add_theme_font_size_override("font_size", 18)
	question.add_theme_color_override(
		"font_color", Color("#F4EBDD")
	)
	content.add_child(question)

	# Buttons.
	var buttons := HBoxContainer.new()
	buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	buttons.add_theme_constant_override("separation", 20)
	content.add_child(buttons)

	var yes_button := Button.new()
	yes_button.text = "Yes, Enter"
	yes_button.custom_minimum_size = Vector2(190, 52)

	buttons.add_child(yes_button)
	_style_button(yes_button, true)
	yes_button.pressed.connect(_on_yes)

	var no_button := Button.new()
	no_button.text = "No, Stay"
	no_button.custom_minimum_size = Vector2(190, 52)

	buttons.add_child(no_button)
	_style_button(no_button, false)
	no_button.pressed.connect(_on_no)

	confirmation.hide()

func _on_body_entered(body: Node3D) -> void:
	if body is CharacterBody3D:
		if str(body.name).to_lower() == "player":
			nearby_player = body
			interaction_hint.show()


func _on_body_exited(body: Node3D) -> void:
	if body == nearby_player:
		interaction_hint.hide()
		nearby_player = null


func _unhandled_key_input(event: InputEvent) -> void:
	if event is InputEventKey:
		if event.pressed and not event.echo:
			if event.physical_keycode == KEY_E:
				if nearby_player != null and not menu_open:
					_open_confirmation()


func _open_confirmation() -> void:
	menu_open = true
	interaction_hint.hide()

	nearby_player.velocity = Vector3.ZERO
	nearby_player.set_physics_process(false)
	nearby_player.set_process_input(false)

	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

	confirmation.show()


func _on_yes() -> void:
	print("Entering Puzzle Library...")
	library_requested.emit()

	_close_confirmation()

	if OS.has_feature("web"):
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

		JavaScriptBridge.eval(
			"window.parent.postMessage({type: 'asterhall-enter-library'}, window.location.origin);"
		)

func _on_no() -> void:
	_close_confirmation()


func _close_confirmation() -> void:
	confirmation.hide()
	menu_open = false

	if is_instance_valid(nearby_player):
		nearby_player.set_physics_process(true)
		nearby_player.set_process_input(true)
		interaction_hint.show()

	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _style_button(button: Button, primary: bool) -> void:
	var normal := StyleBoxFlat.new()

	normal.bg_color = Color("#C5A04B") if primary else Color("#1B2947")
	normal.border_color = Color("#C5A04B")
	normal.set_border_width_all(1)
	normal.set_corner_radius_all(8)

	var hover := normal.duplicate() as StyleBoxFlat
	hover.bg_color = Color("#E8CC83") if primary else Color("#304467")
	hover.border_color = Color("#FFE2A1")

	var pressed := normal.duplicate() as StyleBoxFlat
	pressed.bg_color = Color("#A88132") if primary else Color("#101A34")

	var focus := normal.duplicate() as StyleBoxFlat
	focus.draw_center = false
	focus.border_color = Color("#FFF0B8")
	focus.set_border_width_all(2)

	button.add_theme_stylebox_override("normal", normal)
	button.add_theme_stylebox_override("hover", hover)
	button.add_theme_stylebox_override("pressed", pressed)
	button.add_theme_stylebox_override("focus", focus)

	var font_color: Color = (
		Color("#101A34") if primary else Color("#E8CC83")
	)

	button.add_theme_color_override("font_color", font_color)
	button.add_theme_color_override("font_hover_color", font_color)
	button.add_theme_color_override("font_pressed_color", font_color)
	button.add_theme_color_override("font_focus_color", font_color)
	button.add_theme_font_size_override("font_size", 20)
