extends Node3D

# Per-template layout: idx (templateId-1) -> rows [file, pos, fit]
# fit = bounding box the model is uniformly scaled to fit inside (no distortion).
const LAYOUTS := {
	0: [['lab-bench', Vector3(0, 0, -3.1), Vector3(2.6, 1.0, 1.15)], ['benchtop-ph-meter-cf8b26', Vector3(-0.7, 0, -3.1), Vector3(0.45, 0.42, 0.45)]],
	1: [['meja_komputer', Vector3(0, 0, -2.9), Vector3(1.7, 0.85, 0.9)], ['glass-vial-10-ml-with-crimp-cap', Vector3(0.4, 0, -2.9), Vector3(0.42, 0.42, 0.42)]],
	2: [['pharmacy-wall-shelving', Vector3(0, 0, -3.7), Vector3(2.6, 2.1, 0.55)], ['beaker-set', Vector3(0.9, 0, -3.6), Vector3(0.42, 0.42, 0.42)]],
	3: [['meja_komputer', Vector3(0, 0, -2.9), Vector3(1.7, 0.85, 0.9)], ['tik_komputer_kdr', Vector3(0, 0, -2.9), Vector3(0.42, 0.42, 0.42)]],
	4: [['lab-bench', Vector3(0, 0, -3.1), Vector3(2.6, 1.0, 1.15)], ['pill-bottle', Vector3(0.5, 0, -3.1), Vector3(0.42, 0.42, 0.42)]],
	5: [['pharmacy-dispensing-counter', Vector3(0, 0, -3.0), Vector3(2.3, 1.0, 0.9)], ['tik_komputer_kdr', Vector3(0.3, 0, -3.0), Vector3(0.42, 0.42, 0.42)]],
	6: [['lab-bench', Vector3(0, 0, -3.1), Vector3(2.6, 1.0, 1.15)], ['graduated-cylinder-v1-lod0', Vector3(-0.6, 0, -3.1), Vector3(0.42, 0.42, 0.42)]],
	7: [['pharmacy-dispensing-counter', Vector3(0, 0, -3.0), Vector3(2.3, 1.0, 0.9)], ['blister-pack', Vector3(0.4, 0, -3.0), Vector3(0.42, 0.42, 0.42)]],
	8: [['lab-bench', Vector3(0, 0, -3.1), Vector3(2.6, 1.0, 1.15)]],
	9: [['bangku_sekolah', Vector3(0, 0, -1.4), Vector3(1.8, 0.85, 0.55)]],
}

var callback
var stationId := 'D1-S1'
var room := Node3D.new()
var camera := Camera3D.new()
var ui := CanvasLayer.new()
var panel := VBoxContainer.new()
var statusLabel := Label.new()
var hintLabel := Label.new()
var pickData := {}

func _ready():
	add_child(room)
	add_child(camera)
	camera.position = Vector3(0, 1.65, 3.4)
	add_child(ui)
	ui.add_child(panel)
	panel.position = Vector2(16, 16)
	panel.add_child(statusLabel)
	hintLabel.text = 'Klik kiri objek: interaksi · Klik kanan+geser: putar kamera · WASD: jalan'
	hintLabel.modulate = Color(1, 1, 1, 0.85)
	panel.add_child(hintLabel)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-55, -30, 0)
	add_child(sun)
	var env := Environment.new()
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color.WHITE
	env.ambient_light_energy = 0.85
	var world := WorldEnvironment.new()
	world.environment = env
	add_child(world)
	showStation({'stationId': 'D1-S1', 'templateId': 9, 'title': 'Pratinjau ruang konseling', 'items': []})
	if OS.has_feature('web'):
		callback = JavaScriptBridge.create_callback(onStation)
		JavaScriptBridge.get_interface('window').osceStation = callback
		JavaScriptBridge.eval("window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===parent&&e.data?.channel==='osce-godot'&&e.data.type==='station')window.osceStation(JSON.stringify(e.data))}); parent.postMessage({channel:'osce-godot',type:'ready'},location.origin)", true)

func onStation(args):
	var data = JSON.parse_string(str(args[0]))
	if data is Dictionary: showStation(data)

func showStation(data: Dictionary):
	for child in room.get_children():
		room.remove_child(child)
		child.queue_free()
	for child in panel.get_children():
		if child != statusLabel and child != hintLabel:
			panel.remove_child(child)
			child.queue_free()
	pickData.clear()
	stationId = str(data.get('stationId', ''))
	var idx := clampi(int(data.get('templateId', 9)) - 1, 0, 9)
	statusLabel.text = str(data.get('title', ''))
	# Shell: floor + 3 walls, each collidable so raycasts stay meaningful.
	for spec in [[Vector3(9, 0.1, 9), Vector3(0, -0.05, 0)], [Vector3(9, 3, 0.1), Vector3(0, 1.5, -4.5)], [Vector3(0.1, 3, 9), Vector3(-4.5, 1.5, 0)], [Vector3(0.1, 3, 9), Vector3(4.5, 1.5, 0)]]:
		var m := MeshInstance3D.new()
		var box := BoxMesh.new()
		box.size = spec[0]
		m.mesh = box
		m.position = spec[1]
		room.add_child(m)
		var shellBody := StaticBody3D.new()
		var shellShape := CollisionShape3D.new()
		var shellBox := BoxShape3D.new()
		shellBox.size = spec[0]
		shellShape.shape = shellBox
		shellBody.add_child(shellShape)
		shellBody.position = spec[1]
		room.add_child(shellBody)
	var rows: Array = LAYOUTS.get(idx, LAYOUTS[8])
	if rows.is_empty():
		return
	var prop: Vector3 = place(rows[0][0], rows[0][1], rows[0][2])
	for r in range(1, rows.size()):
		# Small props sit on top of the furniture piece, offset within its footprint.
		place(rows[r][0], rows[0][1] + Vector3(rows[r][1].x, prop.y, rows[r][1].z), rows[r][2])
	if idx == 9:
		return
	for entry in data.get('items', []):
		button(str(entry.label), {'type': 'inspect', 'itemId': entry.id})
	for pair in [['Worksheet', 'worksheet'], ['Referensi', 'reference'], ['Dialog', 'npc']]:
		button(pair[0], {'type': 'action', 'action': pair[1]})

func bounds(node: Node3D, pose: Transform3D, boxes: Array):
	pose = pose * node.transform
	if node is MeshInstance3D and node.mesh:
		boxes.append(pose * node.get_aabb())
	for child in node.get_children():
		if child is Node3D:
			bounds(child, pose, boxes)

# Instantiates a GLB, uniformly scales it to fit inside `fit`, grounds it at pos
# (bottom on pos.y, centered on pos.x/z) and gives it a matching static box collider.
# Returns the scaled size (Vector3; .y = top height) or Vector3.ZERO when missing.
func place(file: String, pos: Vector3, fit: Vector3) -> Vector3:
	var scene = load('res://assets/stage1/' + file + '.glb')
	if scene == null:
		statusLabel.text = statusLabel.text + '  [asset hilang: ' + file + ']'
		return Vector3.ZERO
	var obj = scene.instantiate()
	var boxes := []
	bounds(obj, Transform3D.IDENTITY, boxes)
	if boxes.is_empty():
		obj.free()
		return Vector3.ZERO
	var box: AABB = boxes[0]
	for b in boxes:
		box = box.merge(b)
	var size := box.size.max(Vector3(0.001, 0.001, 0.001))
	# Uniform scale: one factor for all axes, so proportions stay intact.
	var s := minf(minf(fit.x / size.x, fit.y / size.y), fit.z / size.z)
	var scaled := size * s
	var wrapper := Node3D.new()
	room.add_child(wrapper)
	wrapper.add_child(obj)
	# Center x/z on pos, bottom (box.position.y is the AABB min) exactly on pos.y.
	obj.position -= Vector3(box.get_center().x, box.position.y, box.get_center().z)
	wrapper.scale = Vector3(s, s, s)
	wrapper.position = pos
	var body := StaticBody3D.new()
	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = scaled
	collision.shape = shape
	body.add_child(collision)
	body.position = pos + Vector3(0, scaled.y * 0.5, 0)
	room.add_child(body)
	pickData[body] = {'type': 'action', 'action': 'worksheet'}
	return scaled

func button(text: String, msg: Dictionary):
	var b := Button.new()
	b.text = text
	panel.add_child(b)
	b.pressed.connect(send.bind(msg))

func send(msg: Dictionary):
	var payload := msg.duplicate()
	payload.channel = 'osce-godot'
	payload.stationId = stationId
	if OS.has_feature('web'):
		JavaScriptBridge.eval('parent.postMessage(' + JSON.stringify(payload) + ',location.origin)', true)
	else:
		statusLabel.text = 'Pratinjau: ' + str(msg)

func _unhandled_input(event):
	if event is InputEventMouseMotion and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		camera.rotate_y(-event.relative.x * 0.004)
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
		var start := camera.project_ray_origin(event.position)
		var end := start + camera.project_ray_normal(event.position) * 12.0
		var hit := get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(start, end))
		# An empty Dictionary is truthy in GDScript, so guard with is_empty().
		if not hit.is_empty() and pickData.has(hit.collider):
			send(pickData[hit.collider])

func _process(delta: float):
	var move := Vector3(float(Input.is_key_pressed(KEY_D)) - float(Input.is_key_pressed(KEY_A)), 0, float(Input.is_key_pressed(KEY_S)) - float(Input.is_key_pressed(KEY_W)))
	if move == Vector3.ZERO:
		return
	var step: Vector3 = camera.basis * move.normalized() * delta * 2.4
	camera.position.x = clampf(camera.position.x + step.x, -4, 4)
	camera.position.z = clampf(camera.position.z + step.z, -3.5, 4)
