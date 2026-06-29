#pragma once

#include <cmath>
#include <iostream>

namespace vrs {

// 3D Vector class for physics and graphics
struct Vector3 {
    float x, y, z;
    
    // Constructors
    Vector3() : x(0), y(0), z(0) {}
    Vector3(float x, float y, float z) : x(x), y(y), z(z) {}
    Vector3(float value) : x(value), y(value), z(value) {}
    
    // Arithmetic operators
    Vector3 operator+(const Vector3& other) const {
        return Vector3(x + other.x, y + other.y, z + other.z);
    }
    
    Vector3 operator-(const Vector3& other) const {
        return Vector3(x - other.x, y - other.y, z - other.z);
    }
    
    Vector3 operator*(float scalar) const {
        return Vector3(x * scalar, y * scalar, z * scalar);
    }
    
    Vector3 operator/(float scalar) const {
        return Vector3(x / scalar, y / scalar, z / scalar);
    }
    
    Vector3& operator+=(const Vector3& other) {
        x += other.x; y += other.y; z += other.z;
        return *this;
    }
    
    Vector3& operator-=(const Vector3& other) {
        x -= other.x; y -= other.y; z -= other.z;
        return *this;
    }
    
    Vector3& operator*=(float scalar) {
        x *= scalar; y *= scalar; z *= scalar;
        return *this;
    }
    
    Vector3& operator/=(float scalar) {
        x /= scalar; y /= scalar; z /= scalar;
        return *this;
    }
    
    // Comparison operators
    bool operator==(const Vector3& other) const {
        const float epsilon = 1e-6f;
        return std::abs(x - other.x) < epsilon && 
               std::abs(y - other.y) < epsilon && 
               std::abs(z - other.z) < epsilon;
    }
    
    bool operator!=(const Vector3& other) const {
        return !(*this == other);
    }
    
    // Vector operations
    float length() const {
        return std::sqrt(x * x + y * y + z * z);
    }
    
    float lengthSquared() const {
        return x * x + y * y + z * z;
    }
    
    Vector3 normalized() const {
        float len = length();
        if (len > 0.0f) {
            return *this / len;
        }
        return Vector3(0, 0, 0);
    }
    
    void normalize() {
        float len = length();
        if (len > 0.0f) {
            *this /= len;
        }
    }
    
    float dot(const Vector3& other) const {
        return x * other.x + y * other.y + z * other.z;
    }
    
    Vector3 cross(const Vector3& other) const {
        return Vector3(
            y * other.z - z * other.y,
            z * other.x - x * other.z,
            x * other.y - y * other.x
        );
    }
    
    float distance(const Vector3& other) const {
        return (*this - other).length();
    }
    
    float distanceSquared(const Vector3& other) const {
        return (*this - other).lengthSquared();
    }
    
    Vector3 lerp(const Vector3& other, float t) const {
        return *this + (other - *this) * t;
    }
    
    Vector3 reflect(const Vector3& normal) const {
        return *this - normal * (2.0f * this->dot(normal));
    }
    
    // Component access
    float& operator[](int index) {
        return (&x)[index];
    }
    
    const float& operator[](int index) const {
        return (&x)[index];
    }
    
    // Static constants
    static Vector3 Zero() { return Vector3(0, 0, 0); }
    static Vector3 One() { return Vector3(1, 1, 1); }
    static Vector3 Forward() { return Vector3(0, 0, 1); }
    static Vector3 Back() { return Vector3(0, 0, -1); }
    static Vector3 Up() { return Vector3(0, 1, 0); }
    static Vector3 Down() { return Vector3(0, -1, 0); }
    static Vector3 Right() { return Vector3(1, 0, 0); }
    static Vector3 Left() { return Vector3(-1, 0, 0); }
};

// Quaternion class for rotations
struct Quaternion {
    float w, x, y, z;
    
    // Constructors
    Quaternion() : w(1), x(0), y(0), z(0) {}
    Quaternion(float w, float x, float y, float z) : w(w), x(x), y(y), z(z) {}
    
    // Create from axis-angle
    static Quaternion FromAxisAngle(const Vector3& axis, float angle) {
        float half_angle = angle * 0.5f;
        float sin_half = std::sin(half_angle);
        Vector3 normalized_axis = axis.normalized();
        
        return Quaternion(
            std::cos(half_angle),
            normalized_axis.x * sin_half,
            normalized_axis.y * sin_half,
            normalized_axis.z * sin_half
        );
    }
    
    // Create from Euler angles (in radians)
    static Quaternion FromEuler(float pitch, float yaw, float roll) {
        float cp = std::cos(pitch * 0.5f);
        float sp = std::sin(pitch * 0.5f);
        float cy = std::cos(yaw * 0.5f);
        float sy = std::sin(yaw * 0.5f);
        float cr = std::cos(roll * 0.5f);
        float sr = std::sin(roll * 0.5f);
        
        return Quaternion(
            cr * cp * cy + sr * sp * sy,
            sr * cp * cy - cr * sp * sy,
            cr * sp * cy + sr * cp * sy,
            cr * cp * sy - sr * sp * cy
        );
    }
    
    // Quaternion operations
    Quaternion operator*(const Quaternion& other) const {
        return Quaternion(
            w * other.w - x * other.x - y * other.y - z * other.z,
            w * other.x + x * other.w + y * other.z - z * other.y,
            w * other.y - x * other.z + y * other.w + z * other.x,
            w * other.z + x * other.y - y * other.x + z * other.w
        );
    }
    
    Quaternion conjugate() const {
        return Quaternion(w, -x, -y, -z);
    }
    
    float length() const {
        return std::sqrt(w * w + x * x + y * y + z * z);
    }
    
    Quaternion normalized() const {
        float len = length();
        if (len > 0.0f) {
            return Quaternion(w / len, x / len, y / len, z / len);
        }
        return Quaternion();
    }
    
    void normalize() {
        float len = length();
        if (len > 0.0f) {
            w /= len; x /= len; y /= len; z /= len;
        }
    }
    
    // Rotate a vector
    Vector3 rotate(const Vector3& v) const {
        Quaternion q_v(0, v.x, v.y, v.z);
        Quaternion result = (*this) * q_v * this->conjugate();
        return Vector3(result.x, result.y, result.z);
    }
    
    // Convert to Euler angles
    Vector3 toEuler() const {
        Vector3 euler;
        
        // Roll (x-axis rotation)
        float sinr_cosp = 2 * (w * x + y * z);
        float cosr_cosp = 1 - 2 * (x * x + y * y);
        euler.x = std::atan2(sinr_cosp, cosr_cosp);
        
        // Pitch (y-axis rotation)
        float sinp = 2 * (w * y - z * x);
        if (std::abs(sinp) >= 1) {
            euler.y = std::copysign(M_PI / 2, sinp);
        } else {
            euler.y = std::asin(sinp);
        }
        
        // Yaw (z-axis rotation)
        float siny_cosp = 2 * (w * z + x * y);
        float cosy_cosp = 1 - 2 * (y * y + z * z);
        euler.z = std::atan2(siny_cosp, cosy_cosp);
        
        return euler;
    }
    
    // Static constants
    static Quaternion Identity() { return Quaternion(1, 0, 0, 0); }
};

// Global operators
inline Vector3 operator*(float scalar, const Vector3& vector) {
    return vector * scalar;
}

inline std::ostream& operator<<(std::ostream& os, const Vector3& v) {
    os << "(" << v.x << ", " << v.y << ", " << v.z << ")";
    return os;
}

inline std::ostream& operator<<(std::ostream& os, const Quaternion& q) {
    os << "(" << q.w << ", " << q.x << ", " << q.y << ", " << q.z << ")";
    return os;
}

} // namespace vrs
