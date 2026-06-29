// Refined Chassis with chamfered edges and cutouts
$fn = 100;

CHASSIS_WIDTH = 100;
CHASSIS_LENGTH = 140;
CHASSIS_HEIGHT = 8;

color([0.3, 0.3, 0.35]) // Dark Metallic Grey
difference() {
    // Main Plate with chamfered effect (using hull)
    hull() {
        translate([0, 0, CHASSIS_HEIGHT/2 - 1])
        cube([CHASSIS_WIDTH-2, CHASSIS_LENGTH-2, CHASSIS_HEIGHT-2], center=true);
        cube([CHASSIS_WIDTH, CHASSIS_LENGTH, CHASSIS_HEIGHT-4], center=true);
    }

    // Weight-saving cutouts
    for (y = [-35, 35]) {
        translate([0, y, 0]) cylinder(h=CHASSIS_HEIGHT+2, r=18, center=true);
    }

    // Mounting holes near corners
    for (x = [-40, 40]) {
        for (y = [-60, 60]) {
            translate([x, y, 0]) cylinder(h=CHASSIS_HEIGHT+2, r=2.2, center=true);
        }
    }
}
