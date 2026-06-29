// True Omni-Wheel with Rollers
$fn = 100;

WHEEL_RADIUS = 30;
WHEEL_WIDTH = 20;

roller_r = 5;
roller_l = 12;
num_rollers = 10;

rotate([0, 90, 0]) {
    union() {
        // Central Hub
        color([0.2, 0.6, 1.0]) // Blue Hub
        difference() {
            cylinder(h=WHEEL_WIDTH-4, r=WHEEL_RADIUS-roller_r, center=true);
             cylinder(h=WHEEL_WIDTH, r=3, center=true); // Axle hole
        }

        // Rollers arranged around the hub
        color([0.1, 0.1, 0.1]) // Black Rollers
        for (i = [0:num_rollers-1]) {
            angle = i * (360 / num_rollers);
            rotate([0, 0, angle])
            translate([WHEEL_RADIUS - roller_r + 1, 0, 0])
            rotate([90, 45, 0]) // Angled rollers
            cylinder(h=roller_l, r=roller_r, center=true, $fn=30);
        }
    }
}
