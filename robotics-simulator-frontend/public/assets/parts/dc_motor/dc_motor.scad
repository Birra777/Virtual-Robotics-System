// Realistic Motor with Gearbox
$fn = 100;

MOTOR_BODY_LEN = 35;
MOTOR_DIAMETER = 22;

union() {
    // Cylindrical Motor Body
    color([0.3, 0.3, 0.3]) // Dark Grey Metal
    rotate([0, 90, 0])
    cylinder(h=MOTOR_BODY_LEN, r=MOTOR_DIAMETER/2, center=true);

    // Back End Cap
    color("Black")
    translate([-MOTOR_BODY_LEN/2, 0, 0])
    rotate([0, 90, 0])
    cylinder(h=5, r=MOTOR_DIAMETER/2 + 1, center=true);

    // Gearbox Head (Front)
    color([0.8, 0.8, 0.8]) // Silver Gearbox
    translate([MOTOR_BODY_LEN/2 + 8, 0, 0])
    cube([16, MOTOR_DIAMETER+2, MOTOR_DIAMETER+2], center=true);

    // Output Shaft
    color([0.9, 0.9, 0.9]) // Shiny Shaft
    translate([MOTOR_BODY_LEN/2 + 18, 0, 0])
    rotate([0, 90, 0])
    cylinder(h=10, r=2.5, center=true);
}
