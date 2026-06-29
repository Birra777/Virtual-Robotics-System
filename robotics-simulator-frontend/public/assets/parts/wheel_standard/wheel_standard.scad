// Realistic Standard Drive Wheel
$fn = 100;

WHEEL_RADIUS = 30;
WHEEL_WIDTH = 20;

rotate([0, 90, 0]) {
    union() {
        // Tire with simple tread
        color([0.15, 0.15, 0.15])
        difference() {
            cylinder(h=WHEEL_WIDTH, r=WHEEL_RADIUS, center=true);
            cylinder(h=WHEEL_WIDTH+2, r=WHEEL_RADIUS-6, center=true);
            // Tread grooves
            for(r=[0:15:360]) rotate([0,0,r]) translate([WHEEL_RADIUS,0,0]) cube([2,3,WHEEL_WIDTH+2], center=true);
        }

        // Detailed Rim with Spokes
        color([0.7, 0.7, 0.7]) // Silver Rim
        difference() {
            cylinder(h=WHEEL_WIDTH-2, r=WHEEL_RADIUS-6, center=true);
            // Cutouts for spokes
            for(r=[0:60:360]) rotate([0,0,r]) translate([15,0,0]) cylinder(h=WHEEL_WIDTH, r=8, center=true);
            // Center hub hole
            cylinder(h=WHEEL_WIDTH, r=3, center=true);
        }

        // Axle Hub Cap
        color([0.5, 0.5, 0.5])
        translate([0, 0, WHEEL_WIDTH/2])
        cylinder(h=2, r=6, center=true);
    }
}
