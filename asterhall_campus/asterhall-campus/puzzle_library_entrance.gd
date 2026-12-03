extends Area3D

signal library_requested

var nearby_player: CharacterBody3D = null
var menu_open: bool = false
var interaction_hint: Label
var confirmation: ColorRect
@export var marker_height: float = 12.0
@export var marker_pixel_size: float = 0.0012

var destination_marker: Node3D


func _ready() -> void:
	body_entered.connect(_on_body_entered)
	body_exited.connect(_on_body_exited)

	_create_interface()
	_create_destination_marker()


func _create_interface() -> void:
	print("ASTERHALL: LIBRARY INTERFACE LOADED - SVG EMBLEM")
	print("Library script: ", get_script().resource_path)

	var ui := CanvasLayer.new()
	ui.layer = 10
	add_child(ui)

	# Interaction message.
	interaction_hint = Label.new()
	interaction_hint.text = "Press E to enter Puzzle Library"
	interaction_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

	interaction_hint.add_theme_font_size_override(
		"font_size", 24
	)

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

	interaction_hint.mouse_filter = Control.MOUSE_FILTER_IGNORE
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

	university.add_theme_font_size_override(
		"font_size", 12
	)

	university.add_theme_color_override(
		"font_color", Color("#C5A04B")
	)

	content.add_child(university)

	# Library title.
	var heading := Label.new()

	heading.text = "Puzzle Library"
	heading.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

	heading.add_theme_font_size_override(
		"font_size", 36
	)

	heading.add_theme_color_override(
		"font_color", Color("#E8CC83")
	)

	content.add_child(heading)

	# Magical subtitle.
	var subtitle := Label.new()

	subtitle.text = "Knowledge awaits beyond these doors."
	subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

	subtitle.add_theme_font_size_override(
		"font_size", 16
	)

	subtitle.add_theme_color_override(
		"font_color", Color("#D3C9B5")
	)

	content.add_child(subtitle)

	# Asterhall compass decoration.
	_create_compass_emblem(content)

	# Confirmation question.
	var question := Label.new()

	question.text = "Would you like to enter the Puzzle Library?"
	question.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

	question.add_theme_font_size_override(
		"font_size", 18
	)

	question.add_theme_color_override(
		"font_color", Color("#F4EBDD")
	)

	content.add_child(question)

	# Buttons.
	var buttons := HBoxContainer.new()

	buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	buttons.add_theme_constant_override("separation", 20)

	content.add_child(buttons)

	# Enter button.
	var yes_button := Button.new()

	yes_button.text = "Yes, Enter"
	yes_button.custom_minimum_size = Vector2(190, 52)

	buttons.add_child(yes_button)

	_style_button(yes_button, true)
	yes_button.pressed.connect(_on_yes)

	# Stay button.
	var no_button := Button.new()

	no_button.text = "No, Stay"
	no_button.custom_minimum_size = Vector2(190, 52)

	buttons.add_child(no_button)

	_style_button(no_button, false)
	no_button.pressed.connect(_on_no)

	confirmation.hide()


func _create_compass_emblem(parent: VBoxContainer) -> void:
	# Generate the emblem directly from SVG.
	# No external image or special font required.

	var svg_data: String = """
	<svg xmlns="http://www.w3.org/2000/svg"
		width="400" height="60"
		viewBox="0 0 400 60">

		<path
			d="M20 30 H172 M228 30 H380"
			stroke="#C5A04B"
			stroke-width="1.5"
			fill="none"/>

		<circle
			cx="166" cy="30" r="2"
			fill="#C5A04B"/>

		<circle
			cx="234" cy="30" r="2"
			fill="#C5A04B"/>

		<path
			d="M200 4 L207 23 L226 30
			L207 37 L200 56 L193 37
			L174 30 L193 23 Z"
			fill="#E8CC83"/>

		<path
			d="M200 4 L200 30
			L226 30 L207 23 Z"
			fill="#B89040"/>

		<path
			d="M200 56 L200 30
			L174 30 L193 37 Z"
			fill="#B89040"/>

		<path
			d="M200 4 L207 23 L226 30
			L207 37 L200 56 L193 37
			L174 30 L193 23 Z"
			stroke="#F0D594"
			stroke-width="0.8"
			fill="none"/>

	</svg>
	"""

	var emblem_image := Image.new()

	var result := emblem_image.load_svg_from_string(
		svg_data, 2.0
	)

	# Safe fallback if SVG creation fails.
	if result != OK:
		var fallback := HSeparator.new()
		parent.add_child(fallback)
		print("ASTERHALL: Compass fallback loaded")
		return

	var emblem_texture := ImageTexture.create_from_image(
		emblem_image
	)

	var emblem := TextureRect.new()

	emblem.texture = emblem_texture
	emblem.custom_minimum_size = Vector2(0, 48)

	emblem.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	emblem.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED

	emblem.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	emblem.mouse_filter = Control.MOUSE_FILTER_IGNORE

	parent.add_child(emblem)

	print("ASTERHALL: SVG COMPASS EMBLEM LOADED")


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

	if is_instance_valid(destination_marker):
		destination_marker.hide()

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

	normal.bg_color = (
		Color("#C5A04B") if primary
		else Color("#1B2947")
	)

	normal.border_color = Color("#C5A04B")
	normal.set_border_width_all(1)
	normal.set_corner_radius_all(8)

	var hover := normal.duplicate() as StyleBoxFlat

	hover.bg_color = (
		Color("#E8CC83") if primary
		else Color("#304467")
	)

	hover.border_color = Color("#FFE2A1")

	var pressed := normal.duplicate() as StyleBoxFlat

	pressed.bg_color = (
		Color("#A88132") if primary
		else Color("#101A34")
	)

	var focus := normal.duplicate() as StyleBoxFlat

	focus.draw_center = false
	focus.border_color = Color("#FFF0B8")
	focus.set_border_width_all(2)

	button.add_theme_stylebox_override("normal", normal)
	button.add_theme_stylebox_override("hover", hover)
	button.add_theme_stylebox_override("pressed", pressed)
	button.add_theme_stylebox_override("focus", focus)

	var font_color: Color = (
		Color("#101A34") if primary
		else Color("#E8CC83")
	)

	button.add_theme_color_override(
		"font_color", font_color
	)

	button.add_theme_color_override(
		"font_hover_color", font_color
	)

	button.add_theme_color_override(
		"font_pressed_color", font_color
	)

	button.add_theme_color_override(
		"font_focus_color", font_color
	)

	button.add_theme_font_size_override("font_size", 20)

func _create_destination_marker() -> void:
	destination_marker = Node3D.new()
	destination_marker.name = "LibraryDestinationMarker"

	add_child(destination_marker)

	destination_marker.position = Vector3(
		0.0,
		marker_height,
		0.0
	)

	# Gold diamond graphic.
	var svg_data: String = """
	<svg xmlns="http://www.w3.org/2000/svg"
		width="64" height="64"
		viewBox="0 0 64 64">

		<path
			d="M32 3 L61 32 L32 61 L3 32 Z"
			fill="#E8CC83"
			stroke="#101A34"
			stroke-width="4"/>

		<path
			d="M32 13 L51 32 L32 51 L13 32 Z"
			fill="#C5A04B"/>

		<path
			d="M32 13 L32 32 L51 32 Z"
			fill="#F0D594"/>

	</svg>
	"""

	var marker_image := Image.new()

	var result := marker_image.load_svg_from_string(
		svg_data
	)

	if result == OK:
		var diamond := Sprite3D.new()

		diamond.texture = ImageTexture.create_from_image(
			marker_image
		)

		diamond.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		diamond.fixed_size = true
		diamond.no_depth_test = true
		diamond.pixel_size = marker_pixel_size
		diamond.offset = Vector2(0, 58)

		destination_marker.add_child(diamond)

	# Building name.
	var building_label := Label3D.new()

	building_label.text = "PUZZLE LIBRARY"

	building_label.font_size = 40
	building_label.outline_size = 10

	building_label.modulate = Color("#E8CC83")
	building_label.outline_modulate = Color("#101A34")

	building_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	building_label.fixed_size = true
	building_label.no_depth_test = true
	building_label.pixel_size = marker_pixel_size

	building_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	building_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER

	destination_marker.add_child(building_label)

	print("ASTERHALL: LIBRARY DESTINATION MARKER LOADED")
	
	if OS.has_feature("web"):
		var has_visited: bool = bool(
		JavaScriptBridge.eval(
			"try { localStorage.getItem('asterhall_library_visited') === 'true' ? 1 : 0; } catch (e) { 0; }"
		)
	)

		if has_visited:
			destination_marker.hide()
